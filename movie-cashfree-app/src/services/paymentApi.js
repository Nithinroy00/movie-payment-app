export async function createOrder(movieData = null) {
    const res = await fetch("/api/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        movieId: movieData?.imdbID || null,
        movieTitle: movieData?.Title || null,
        customerEmail: movieData?.customerEmail || null,
        customerPhone: movieData?.customerPhone || null,
      }),
    });
    return res.json();
  }
  