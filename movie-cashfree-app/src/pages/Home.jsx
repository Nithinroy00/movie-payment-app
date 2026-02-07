import { useState } from "react";
import { searchMovies } from "../services/movieApi";
import { createOrder } from "../services/paymentApi";
import MovieCard from "../components/MovieCard";
import "../styles/Home.css";

function Home() {
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) {
      setError("Please enter a movie name");
      return;
    }

    setLoading(true);
    setError("");
    setHasSearched(true);

    try {
      const data = await searchMovies(query);
      if (data.Error) {
        setError(data.Error);
        setMovies([]);
      } else {
        setMovies(data.Search || []);
      }
    } catch (err) {
      setError("Failed to search movies. Please try again.");
      setMovies([]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handlePayment = async (movie) => {
    try {
      // Show loading state
      setLoading(true);
      setError("");
      
      const data = await createOrder(movie);
      console.log("Order creation response:", data);
      
      if (!data) {
        setError("Payment initialization failed: No response from server");
        setLoading(false);
        alert("Payment initialization failed: No response from server");
        return;
      }

      if (data.error) {
        console.error("Server error:", data);
        setError(data.error);
        setLoading(false);
        alert(`Payment initialization failed: ${data.error}`);
        return;
      }

      // Check for payment_session_id or payment_token
      const paymentSessionId = data.payment_session_id || data.paymentSessionId;
      const paymentToken = data.payment_token || data.paymentToken;
      const orderId = data.order_id || data.orderId;
      
      // Wait for Cashfree SDK to be available
      const waitForCashfree = (maxAttempts = 20) => {
        return new Promise((resolve, reject) => {
          let attempts = 0;
          const checkSDK = () => {
            attempts++;
            if (window.Cashfree) {
              resolve(window.Cashfree);
            } else if (attempts >= maxAttempts) {
              reject(new Error("Cashfree SDK not loaded"));
            } else {
              setTimeout(checkSDK, 100);
            }
          };
          checkSDK();
        });
      };

      if (paymentSessionId) {
        console.log("Using payment_session_id:", paymentSessionId);
        
        try {
          await waitForCashfree();
          
          // Initialize Cashfree SDK v3
          const cashfree = window.Cashfree({
            mode: "sandbox" // Change to "production" for live
          });
          
          // Open checkout page
          cashfree.checkout({
            paymentSessionId: paymentSessionId,
            redirectTarget: "_self"
          });
        } catch (sdkError) {
          console.error("Cashfree SDK error:", sdkError);
          // Fallback: direct URL redirect
          const checkoutUrl = `https://sandbox.cashfree.com/pg/view/sessions/checkout?payment_session_id=${paymentSessionId}`;
          console.log("Falling back to direct URL redirect:", checkoutUrl);
          window.location.href = checkoutUrl;
        }
      } else if (paymentToken) {
        console.log("Using payment_token:", paymentToken);
        // For payment_token, use direct URL redirect
        const checkoutUrl = `https://sandbox.cashfree.com/pg/checkout/payment/${paymentToken}`;
        console.log("Redirecting with payment_token:", checkoutUrl);
        window.location.href = checkoutUrl;
      } else if (orderId) {
        console.log("Using order_id for redirect:", orderId);
        // Try multiple possible checkout URL formats
        const checkoutUrls = [
          `https://sandbox.cashfree.com/pg/checkout/${orderId}`,
          `https://sandbox.cashfree.com/pg/orders/${orderId}/payments`,
          `https://sandbox.cashfree.com/pg/view/orders/${orderId}`
        ];
        
        // Try the first URL format
        console.log("Redirecting with order_id:", checkoutUrls[0]);
        window.location.href = checkoutUrls[0];
      } else {
        console.error("No payment identifier found in response:", data);
        console.error("Available keys in response:", Object.keys(data));
        setError("Payment initialization failed: No payment identifier found");
        setLoading(false);
        alert("Payment initialization failed: No payment identifier found. Check console for details.");
      }
    } catch (err) {
      console.error("Payment error:", err);
      setError(err.message || "Payment initialization failed");
      setLoading(false);
      alert(`Payment initialization failed: ${err.message || "Please try again."}`);
    }
  };

  return (
    <div className="home-container">
      <div className="hero-section">
        <h1 className="hero-title">
          <span className="icon">🎬</span>
          Discover Amazing Movies
        </h1>
        <p className="hero-subtitle">
          Search for your favorite movies and unlock premium content
        </p>
        
        <div className="search-container">
          <div className="search-box">
            <input
              type="text"
              className="search-input"
              placeholder="Search for a movie..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={loading}
            />
            <button 
              className="search-button"
              onClick={handleSearch}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Searching...
                </>
              ) : (
                <>
                  <span>🔍</span>
                  Search
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}
      </div>

      {hasSearched && !loading && (
        <div className="results-section">
          {movies.length > 0 ? (
            <>
              <h2 className="results-title">
                Found {movies.length} {movies.length === 1 ? "movie" : "movies"}
              </h2>
              <div className="movies-grid">
                {movies.map((movie) => (
                  <MovieCard
                    key={movie.imdbID}
                    movie={movie}
                    onPay={handlePayment}
                    isProcessing={loading}
                  />
                ))}
              </div>
            </>
          ) : !error && (
            <div className="no-results">
              <p>No movies found. Try a different search term.</p>
            </div>
          )}
        </div>
      )}

      {!hasSearched && !loading && (
        <div className="welcome-message">
          <div className="welcome-icon">🎭</div>
          <h2>Start Your Movie Journey</h2>
          <p>Search for any movie to see details, posters, and more!</p>
        </div>
      )}
    </div>
  );
}

export default Home;
