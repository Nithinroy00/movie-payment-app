import "../styles/MovieCard.css";

function MovieCard({ movie, onPay, isProcessing = false }) {
  const handlePayment = () => {
    if (onPay && !isProcessing) {
      onPay(movie);
    }
  };

  return (
    <div className="movie-card">
      <div className="movie-poster">
        {movie.Poster && movie.Poster !== "N/A" ? (
          <img 
            src={movie.Poster} 
            alt={movie.Title}
            onError={(e) => {
              e.target.src = "https://via.placeholder.com/300x450?text=No+Image";
            }}
          />
        ) : (
          <div className="no-poster">
            <span>🎬</span>
            <p>No Poster Available</p>
          </div>
        )}
      </div>
      
      <div className="movie-details">
        <h3 className="movie-title">{movie.Title}</h3>
        <div className="movie-info">
          <span className="movie-year">📅 {movie.Year}</span>
          {movie.Type && (
            <span className="movie-type">
              {movie.Type.charAt(0).toUpperCase() + movie.Type.slice(1)}
            </span>
          )}
        </div>
        <button 
          className="pay-button" 
          onClick={handlePayment}
          disabled={isProcessing}
        >
          {isProcessing ? "Processing..." : "Unlock Premium - ₹99"}
        </button>
      </div>
    </div>
  );
}

export default MovieCard;
  