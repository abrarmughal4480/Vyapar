const config = {
  port: process.env.PORT || 5000,
  dbUrl: process.env.MONGODB_URI || process.env.DB_URL || 'mongodb://127.0.0.1:27017/tradedesk',
  frontendUrl: process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000',
};
export default config; 