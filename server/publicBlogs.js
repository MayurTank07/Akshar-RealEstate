const API_BASE_URL =
  process.env.VITE_API_BASE_URL ||
  process.env.API_BASE_URL ||
  "https://akshar-realestate-backend.onrender.com/api";

export async function fetchPublicBlogs() {
  const response = await fetch(`${API_BASE_URL}/public/blogs?limit=50`, {
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Blog feed unavailable");
  const payload = await response.json();
  if (!Array.isArray(payload?.data)) throw new Error("Incomplete blog feed");
  return payload.data;
}
