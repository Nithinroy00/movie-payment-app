import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/PaymentSuccess.css";

function PaymentSuccess() {
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");

    if (!orderId) {
      setError("No order ID found");
      setLoading(false);
      return;
    }

    fetch(`/api/verify-payment?orderId=${orderId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
        } else {
          setOrderData(data);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Payment verification error:", err);
        setError("Failed to verify payment. Please try again.");
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="payment-success-container">
        <div className="payment-status checking">
          <div className="spinner"></div>
          <h2>Verifying payment...</h2>
          <p>Please wait while we confirm your payment</p>
        </div>
      </div>
    );
  }

  if (error || !orderData) {
    return (
      <div className="payment-success-container">
        <div className="payment-status failed">
          <div className="status-icon">❌</div>
          <h2>Payment Verification Failed</h2>
          <p>{error || "Unable to verify payment status"}</p>
          <button className="action-button" onClick={() => navigate("/")}>
            Go Back Home
          </button>
        </div>
      </div>
    );
  }

  const isPaid = orderData.order_status === "PAID";
  const isPending = orderData.order_status === "ACTIVE" || orderData.payment_status === "PENDING";
  const isFailed = orderData.order_status === "FAILED" || orderData.order_status === "CANCELLED";

  return (
    <div className="payment-success-container">
      <div className={`payment-status ${isPaid ? "success" : isFailed ? "failed" : "pending"}`}>
        <div className="status-icon">
          {isPaid ? "✅" : isFailed ? "❌" : "⏳"}
        </div>
        <h2>
          {isPaid
            ? "Payment Successful!"
            : isFailed
            ? "Payment Failed"
            : "Payment Pending"}
        </h2>
        <p>
          {isPaid
            ? "Your premium access has been unlocked!"
            : isFailed
            ? orderData.payment_message || "Your payment could not be processed."
            : "Your payment is being processed. Please wait..."}
        </p>

        <div className="order-details">
          <h3>Order Details</h3>
          <div className="detail-row">
            <span className="detail-label">Order ID:</span>
            <span className="detail-value">{orderData.order_id}</span>
          </div>
          {orderData.cf_order_id && (
            <div className="detail-row">
              <span className="detail-label">CF Order ID:</span>
              <span className="detail-value">{orderData.cf_order_id}</span>
            </div>
          )}
          <div className="detail-row">
            <span className="detail-label">Amount:</span>
            <span className="detail-value">₹{orderData.order_amount}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Status:</span>
            <span className={`detail-value status-badge ${orderData.order_status?.toLowerCase()}`}>
              {orderData.order_status || "Unknown"}
            </span>
          </div>
          {orderData.order_time && (
            <div className="detail-row">
              <span className="detail-label">Date:</span>
              <span className="detail-value">
                {new Date(orderData.order_time).toLocaleString()}
              </span>
            </div>
          )}
        </div>

        <div className="action-buttons">
          {isPaid && (
            <button className="action-button primary" onClick={() => navigate("/")}>
              Continue Browsing
            </button>
          )}
          {!isPaid && (
            <button className="action-button" onClick={() => navigate("/")}>
              Go Back Home
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default PaymentSuccess;
