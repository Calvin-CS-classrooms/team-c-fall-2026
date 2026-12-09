// Sets up the Express application, enables CORS, and connects the API routes for retrieving campus locations
const express = require("express");
const cors = require("cors");
const locationsRouter = require("./routes/locations");
const spacesRouter = require("./routes/spaces");
const ratingsRouter = require("./routes/ratings");
const favoritesRouter = require("./routes/favorites");
const referenceRouter = require("./routes/reference");
const notificationsRouter = require("./routes/notifications");
const authRouter = require("./routes/auth");
const suggestionsRouter = require("./routes/suggestions");
const usersRouter = require("./routes/users");
const commentsRouter = require("./routes/comments");

const app = express();

app.use(cors({
  origin: "http://localhost:8081"
}));

app.use(express.json());

app.use("/api/locations", locationsRouter);
app.use("/api/spaces", spacesRouter);
app.use("/api/ratings", ratingsRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/reference", referenceRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/auth", authRouter);
app.use("/api/suggestions", suggestionsRouter);
app.use("/api/users", usersRouter);
app.use("/api", commentsRouter);

module.exports = app;