/** @type {import('next').NextConfig} */
module.exports = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // The links in emails carry a secret; other sites must not see the address.
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};
