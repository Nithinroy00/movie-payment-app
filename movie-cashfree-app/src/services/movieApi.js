export async function searchMovies(query) {
  const res = await fetch(
    `/api/search-movies?query=${encodeURIComponent(query)}`
  );
  
  if (!res.ok) {
    throw new Error(`Failed to search movies: ${res.statusText}`);
  }
  
  return res.json();
}
