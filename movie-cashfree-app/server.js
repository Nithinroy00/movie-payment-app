import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Simple order storage (replace with real database in production)
const ORDERS_FILE = path.join(__dirname, 'orders.json');

// Order storage functions
function saveOrder(orderData) {
  try {
    let orders = [];
    if (fs.existsSync(ORDERS_FILE)) {
      const fileContent = fs.readFileSync(ORDERS_FILE, 'utf8');
      if (fileContent.trim()) {
        orders = JSON.parse(fileContent);
      }
    }
    
    // Check if order already exists and update it, otherwise add new
    const existingIndex = orders.findIndex(o => o.orderId === orderData.orderId);
    if (existingIndex >= 0) {
      orders[existingIndex] = { ...orders[existingIndex], ...orderData };
    } else {
      orders.push(orderData);
    }
    
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
  } catch (error) {
    console.error('Error saving order:', error);
  }
}

function getOrders() {
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const fileContent = fs.readFileSync(ORDERS_FILE, 'utf8');
      if (fileContent.trim()) {
        return JSON.parse(fileContent);
      }
    }
    return [];
  } catch (error) {
    console.error('Error reading orders:', error);
    return [];
  }
}

function getOrderById(orderId) {
  const orders = getOrders();
  return orders.find(o => o.orderId === orderId);
}

// Create Order API
app.post('/api/create-order', async (req, res) => {
  try {
    const { movieId, movieTitle, customerEmail, customerPhone } = req.body;

    const orderId = "order_" + Date.now();
    const orderAmount = 99;

    const orderPayload = {
      order_id: orderId,
      order_amount: orderAmount,
      order_currency: "INR",
      customer_details: {
        customer_id: `cust_${Date.now()}`,
        customer_email: customerEmail || "test@test.com",
        customer_phone: customerPhone || "9999999999",
      },
      order_meta: {
        return_url: `${process.env.FRONTEND_URL || "http://localhost:5173"}/payment-success?order_id={order_id}`,
        ...(movieId && { movie_id: movieId }),
        ...(movieTitle && { movie_title: movieTitle }),
      },
    };

    // Step 1: Create the order - Try with latest API version first
    const orderResponse = await fetch("https://sandbox.cashfree.com/pg/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": process.env.CF_APP_ID,
        "x-client-secret": process.env.CF_SECRET_KEY,
        "x-api-version": "2023-08-01", // Updated to latest API version
      },
      body: JSON.stringify(orderPayload),
    });

    const orderData = await orderResponse.json();

    console.log('Order creation response (full):', JSON.stringify(orderData, null, 2));
    console.log('Response keys:', Object.keys(orderData));

    if (!orderResponse.ok || !orderData.order_id) {
      console.error('Failed to create order:', orderData);
      return res.status(orderResponse.status || 500).json(orderData);
    }

    // Check for payment_session_id in various possible locations
    let paymentSessionId = orderData.payment_session_id || 
                          orderData.paymentSessionId || 
                          orderData.paymentSession?.payment_session_id;

    console.log('Initial payment_session_id check:', paymentSessionId);

    // If still not found, check for payment_token (used in older API versions)
    if (!paymentSessionId) {
      console.log('payment_session_id not found, checking for payment_token...');
      paymentSessionId = orderData.payment_token || orderData.paymentToken;
      console.log('payment_token found:', paymentSessionId);
    }

    // If still not present, try to create payment session using the sessions endpoint
    if (!paymentSessionId) {
      console.log('payment_session_id not in order response, attempting to create session...');
      
      // Step 2: Create payment session for the order
      const sessionPayload = {
        payment_method: {
          upi: {},
          card: {},
          netbanking: {},
          wallet: {}
        }
      };

      try {
        const sessionResponse = await fetch(
          `https://sandbox.cashfree.com/pg/orders/${orderData.order_id}/sessions`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-client-id": process.env.CF_APP_ID,
              "x-client-secret": process.env.CF_SECRET_KEY,
              "x-api-version": "2023-08-01", // Updated to match order creation
            },
            body: JSON.stringify(sessionPayload),
          }
        );

        const sessionData = await sessionResponse.json();
        console.log('Session creation response:', JSON.stringify(sessionData, null, 2));

        if (sessionResponse.ok && sessionData.payment_session_id) {
          paymentSessionId = sessionData.payment_session_id;
          console.log('Successfully created payment session:', paymentSessionId);
        } else {
          console.error('Failed to create payment session. Response:', sessionData);
          console.error('Session response status:', sessionResponse.status);
        }
      } catch (sessionError) {
        console.error('Error creating payment session:', sessionError);
      }
    }

    // Even if payment_session_id is not available, return the order data
    // so frontend can try alternative methods (order_id, payment_token, etc.)
    if (!paymentSessionId) {
      console.warn('No payment_session_id available, but returning order data for fallback options');
      console.log('Available order data:', {
        order_id: orderData.order_id,
        payment_token: orderData.payment_token,
        order_token: orderData.order_token,
        cf_order_id: orderData.cf_order_id
      });
    }

    // Save order to database
    const orderRecord = {
      orderId: orderData.order_id,
      cfOrderId: orderData.cf_order_id || null,
      amount: orderAmount,
      currency: "INR",
      status: "CREATED",
      paymentStatus: "PENDING",
      customerDetails: orderPayload.customer_details,
      movieId: movieId || null,
      movieTitle: movieTitle || null,
      paymentSessionId: paymentSessionId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    saveOrder(orderRecord);
    console.log(`Order created and saved: ${orderId}, Payment session: ${paymentSessionId}`);

    // Return both order data and payment_session_id
    const responseData = {
      ...orderData,
    };
    
    // Add payment_session_id if we have it
    if (paymentSessionId) {
      responseData.payment_session_id = paymentSessionId;
    }
    
    // Also include payment_token if available (for fallback)
    if (orderData.payment_token) {
      responseData.payment_token = orderData.payment_token;
    }
    
    console.log('Sending response to frontend:', JSON.stringify(responseData, null, 2));
    
    res.status(200).json(responseData);
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order', details: error.message });
  }
});

// Verify Payment API
app.get('/api/verify-payment', async (req, res) => {
  try {
    const { orderId } = req.query;

    if (!orderId) {
      return res.status(400).json({ error: "orderId is required" });
    }

    const response = await fetch(
      `https://sandbox.cashfree.com/pg/orders/${orderId}`,
      {
        headers: {
          "x-client-id": process.env.CF_APP_ID,
          "x-client-secret": process.env.CF_SECRET_KEY,
          "x-api-version": "2022-09-01",
        },
      }
    );

    const data = await response.json();
    
    // Update local order status if payment is verified
    if (response.ok && data.order_status) {
      const localOrder = getOrderById(orderId);
      if (localOrder) {
        localOrder.status = data.order_status;
        localOrder.paymentStatus = data.payment_status || data.order_status;
        localOrder.updatedAt = new Date().toISOString();
        if (data.payment_message) {
          localOrder.paymentMessage = data.payment_message;
        }
        saveOrder(localOrder);
      }
    }
    
    res.status(response.ok ? 200 : response.status).json(data);
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// Webhook endpoint for Cashfree payment notifications
app.post('/api/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const signature = req.headers['x-cf-signature'];
    const payload = req.body;
    
    // Note: In production, you should verify the webhook signature
    // using Cashfree's webhook secret for security
    // const isValid = verifyWebhookSignature(payload, signature, process.env.CF_WEBHOOK_SECRET);
    
    const webhookData = JSON.parse(payload.toString());
    const { orderId, orderStatus, paymentStatus, paymentMessage } = webhookData.data || webhookData;
    
    console.log(`Webhook received - Order: ${orderId}, Status: ${orderStatus || 'N/A'}`);
    
    // Update order in database
    const localOrder = getOrderById(orderId);
    if (localOrder) {
      localOrder.status = orderStatus || localOrder.status;
      localOrder.paymentStatus = paymentStatus || orderStatus || localOrder.paymentStatus;
      localOrder.updatedAt = new Date().toISOString();
      if (paymentMessage) {
        localOrder.paymentMessage = paymentMessage;
      }
      saveOrder(localOrder);
      console.log(`Order ${orderId} updated via webhook: ${orderStatus}`);
    } else {
      console.log(`Order ${orderId} not found in local database`);
    }
    
    // Handle different payment statuses
    if (orderStatus === 'PAID') {
      console.log(`✅ Order ${orderId} is PAID - Premium should be unlocked`);
      // Here you can add logic to:
      // - Send confirmation email
      // - Unlock premium features
      // - Update user subscription
    } else if (orderStatus === 'FAILED' || orderStatus === 'CANCELLED') {
      console.log(`❌ Order ${orderId} is ${orderStatus}`);
      // Handle failed/cancelled payments
    }
    
    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ error: 'Webhook processing failed' });
  }
});

// Get all orders (for admin dashboard)
app.get('/api/orders', async (req, res) => {
  try {
    const orders = getOrders();
    // Sort by most recent first
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.status(200).json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Get single order by ID
app.get('/api/orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = getOrderById(orderId);
    
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.status(200).json(order);
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// Search Movies API (proxies OMDB API)
app.get('/api/search-movies', async (req, res) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({ error: "Search query is required" });
    }

    if (!process.env.OMDB_API_KEY) {
      return res.status(500).json({ error: "OMDB API key is not configured" });
    }

    const response = await fetch(
      `https://www.omdbapi.com/?apikey=${process.env.OMDB_API_KEY}&s=${encodeURIComponent(query)}`
    );

    const data = await response.json();
    res.status(200).json(data);
  } catch (error) {
    console.error('Error searching movies:', error);
    res.status(500).json({ error: 'Failed to search movies' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
});

