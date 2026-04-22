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
  fs.mkdirSync(uploadPath, { recursive: true, mode: 0o755 });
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
    if (!req.file) return res.status(400).json({ success: false, message: "Image is required" });

    const banner = new Banner({
      ...req.body,
      image: req.file.filename
    });

    await banner.save();
    res.json({ success: true, data: banner });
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
    res.json({ success: true, data: banners });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});



// ===============================
// UPDATE BANNER
// ===============================

router.put("/update/:id", upload.single("image"), async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

    const updateData = { ...req.body };

    if (req.file) {
      // Delete old image
      const oldImagePath = path.join(uploadPath, banner.image);
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
      updateData.image = req.file.filename;
    }

    const updatedBanner = await Banner.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );

    res.json({ success: true, data: updatedBanner });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});



// ===============================
// DELETE BANNER
// ===============================

router.delete("/delete/:id", async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (banner) {
      const imagePath = path.join(uploadPath, banner.image);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
      await Banner.findByIdAndDelete(req.params.id);
    }

    res.json({ success: true, message: "Banner deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


export default router;