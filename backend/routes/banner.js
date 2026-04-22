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
    console.log(`[BannerUpload] Multer destination hit for file: ${file.originalname}`);
    cb(null, uploadPath);
  },

  filename: function (req, file, cb) {
    const fname = Date.now() + path.extname(file.originalname);
    console.log(`[BannerUpload] Multer generating filename: ${fname}`);
    cb(null, fname);
  }

});

const upload = multer({ storage });



// ===============================
// CREATE BANNER
// ===============================

router.post("/create", upload.single("image"), async (req, res) => {
  console.log("[BannerUpload] POST /create hit");
  console.log("[BannerUpload] Request Body:", JSON.stringify(req.body, null, 2));
  
  try {
    if (!req.file) {
      console.error("[BannerUpload] Error: No file provided in request");
      return res.status(400).json({ success: false, message: "Image is required" });
    }

    console.log("[BannerUpload] File received:", {
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype,
      path: req.file.path
    });

    const banner = new Banner({
      ...req.body,
      image: req.file.filename
    });

    console.log("[BannerUpload] Saving banner to DB...");
    await banner.save();
    console.log("[BannerUpload] Success: Banner saved with ID:", banner._id);
    
    res.json({ success: true, data: banner });
  } catch (err) {
    console.error("[BannerUpload] Create Error:", err.message);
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
  console.log(`[BannerUpload] PUT /update/${req.params.id} hit`);
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      console.error("[BannerUpload] Error: Banner not found for ID:", req.params.id);
      return res.status(404).json({ success: false, message: "Banner not found" });
    }

    const updateData = { ...req.body };

    if (req.file) {
      console.log("[BannerUpload] New file received for update:", req.file.filename);
      // Delete old image
      const oldImagePath = path.join(uploadPath, banner.image);
      if (fs.existsSync(oldImagePath)) {
        console.log("[BannerUpload] Deleting old image:", oldImagePath);
        fs.unlinkSync(oldImagePath);
      }
      updateData.image = req.file.filename;
    }

    console.log("[BannerUpload] Updating DB record...");
    const updatedBanner = await Banner.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );

    console.log("[BannerUpload] Update success for ID:", updatedBanner._id);
    res.json({ success: true, data: updatedBanner });
  } catch (err) {
    console.error("[BannerUpload] Update Error:", err.message);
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