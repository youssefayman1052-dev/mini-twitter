// app.js - builds the Express app and exports it (it does NOT start the server)
const express = require("express");
const mongoose = require("mongoose");

const app = express();
app.use(express.json());

// ---- Schemas ----
// make responses use "id" instead of "_id" / "__v"
const jsonOptions = {
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
  },
};

const commentSchema = new mongoose.Schema(
  { content: { type: String, required: true } },
  { toJSON: jsonOptions }
);

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    content: { type: String, required: true },
    comments: [commentSchema],
  },
  { toJSON: jsonOptions }
);

const Post = mongoose.model("Post", postSchema);

// ---- Helpers ----
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

function validateId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: "Post not found" });
  }
  next();
}

// ---- Health check (used by the CI test and by Railway) ----
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// ---- POSTS ----
app.get("/posts", asyncHandler(async (req, res) => {
  res.status(200).json(await Post.find());
}));

app.post("/posts", asyncHandler(async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "title and content are required" });
  }
  const post = await Post.create({ title, content });
  res.status(201).json(post);
}));

app.get("/posts/:id", validateId, asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.status(200).json(post);
}));

app.put("/posts/:id", validateId, asyncHandler(async (req, res) => {
  const update = {};
  if (req.body.title !== undefined) update.title = req.body.title;
  if (req.body.content !== undefined) update.content = req.body.content;
  const post = await Post.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true,
  });
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.status(200).json(post);
}));

app.delete("/posts/:id", validateId, asyncHandler(async (req, res) => {
  const post = await Post.findByIdAndDelete(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.status(204).end();
}));

// ---- COMMENTS ----
app.get("/posts/:id/comments", validateId, asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.status(200).json(post.comments);
}));

app.post("/posts/:id/comments", validateId, asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: "content is required" });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  post.comments.push({ content });
  await post.save();
  res.status(201).json(post.comments[post.comments.length - 1]);
}));

// ---- Error handler ----
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === "ValidationError") {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
