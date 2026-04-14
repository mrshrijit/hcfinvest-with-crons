import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Banner from "../models/Banner.js";

const router = express.Router();


// ===============================
// Ensure Upload Folder Exists
// ===============================

const uploadPath = "uploads/banners";

if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}


// ===============================
// Multer Storage
// ===============================

const storage = multer.diskStorage({

  destination: function (req, file, cb) {
    cb(null, uploadPath);
  },

  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }

});

const upload = multer({ storage });



// ===============================
// CREATE BANNER
// ===============================

router.post("/create", upload.single("image"), async (req, res) => {
  try {
    const { title, desc, highlight } = req.body;

    const banner = new Banner({
      title,
      desc,
      highlight,
      image: req.file.filename
    });

    await banner.save();

    res.json({
      success: true,
      data: banner
    });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});



// ===============================
// GET ALL BANNERS
// ===============================

router.get("/getall", async (req, res) => {
  try {
    const banners = await Banner.find({ active: true }).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: banners
    });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});



// ===============================
// DELETE BANNER
// ===============================

router.delete("/delete/:id", async (req, res) => {

  try {

    await Banner.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "Banner deleted successfully"
    });

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message
    });

  }

});


export default router;