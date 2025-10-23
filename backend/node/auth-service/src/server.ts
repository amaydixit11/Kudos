import app from "./app";
import dotenv from "dotenv";
import "dotenv/config";
import prisma from "./utils/prisma";
dotenv.config();

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Auth Service running on port ${PORT}`);
});
