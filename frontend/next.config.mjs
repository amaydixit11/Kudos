/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Pages that need an account have nothing to show in watch-only mode
  async redirects() {
    if (process.env.NEXT_PUBLIC_WATCH_ONLY !== "1") return []
    const pages = ["", "login", "onboarding", "compose", "wallet", "settings", "search", "analytics", "notifications", "leaderboard", "bookmarks"]
    return pages.map((page) => ({ source: `/${page}`, destination: "/feed", permanent: false }))
  },
}

export default nextConfig
