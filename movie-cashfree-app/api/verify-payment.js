export default async function handler(req, res) {
    const { orderId } = req.query;
  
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
    res.status(200).json(data);
  }
  