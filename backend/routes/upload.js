const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimiter');

// Allowed roles for uploading files
const ALLOWED_ROLES = ['admin', 'restaurant', 'delivery'];

// Configure multer storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Directory where files will be saved
  },
  filename: function (req, file, cb) {
    // Generate a completely clean, randomized safe filename to prevent traversal attacks
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `img-${uniqueSuffix}${ext}`);
  }
});

/**
 * MIME-type validation using file extension + mimetype double-check.
 * This prevents attackers from uploading scripts disguised as images.
 */
const ALLOWED_EXTENSIONS = /\.(jpg|jpeg|png|webp)$/i;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({ 
  storage: storage,
  limits: { 
    fileSize: 5 * 1024 * 1024, // 5MB max size
    files: 1                    // Max 1 file per request
  },
  fileFilter: (req, file, cb) => {
    // 1. Check file extension
    if (!ALLOWED_EXTENSIONS.test(file.originalname)) {
      return cb(new Error('Only image files (jpg, jpeg, png, webp) are allowed.'), false);
    }
    // 2. Check MIME type (prevents Content-Type spoofing)
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Invalid file type. Upload rejected.'), false);
    }
    cb(null, true);
  }
});

// Helper to verify magic bytes of the image (signature verification)
const verifyImageMagicBytes = (filePath) => {
  try {
    const buffer = Buffer.alloc(12);
    const fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buffer, 0, 12, 0);
    fs.closeSync(fd);

    const hex = buffer.toString('hex');

    // JPEG: Starts with ffd8
    if (hex.startsWith('ffd8')) return 'image/jpeg';
    
    // PNG: Starts with 89504e47
    if (hex.startsWith('89504e47')) return 'image/png';
    
    // WebP: Starts with 52494646 (RIFF) and has 57454250 (WEBP) at bytes 8-11
    if (hex.startsWith('52494646') && hex.substring(16, 24) === '57454250') {
      return 'image/webp';
    }

    return null;
  } catch (err) {
    console.error('[SECURITY] Error reading magic bytes:', err.message);
    return null;
  }
};

// @route   POST api/upload
// @desc    Upload an image and return its URL
// @access  Private — requires valid JWT token (auth middleware) + specific roles
router.post('/', auth, uploadLimiter, (req, res, next) => {
  // Role-Based Access Control check
  if (!ALLOWED_ROLES.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied. You do not have permission to upload files.' });
  }
  next();
}, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a valid image file.' });
    }
    
    const filePath = req.file.path;

    // Advanced Image Validation: check file signature (magic bytes)
    const detectedMime = verifyImageMagicBytes(filePath);
    if (!detectedMime || !ALLOWED_MIME_TYPES.includes(detectedMime)) {
      // Immediate clean up of malicious/invalid file
      fs.unlinkSync(filePath);
      console.warn(`[SECURITY ALERT] Rejected spoofed/malicious upload attempt from IP: ${req.ip}`);
      return res.status(400).json({ message: 'Invalid image content signature. Upload rejected.' });
    }
    
    // Construct the public URL for the uploaded file
    const protocol = req.protocol;
    const host = req.get('host');
    const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
    
    res.json({ imageUrl: fileUrl });
  } catch (error) {
    console.error('[UPLOAD] Error:', error.message);
    // Cleanup if file was written but error occurred
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (e) {}
    }
    res.status(500).json({ message: 'Image upload failed.' });
  }
});

// @route   POST api/upload/public
// @desc    Upload an image publicly (for registration/signup before auth exists)
// @access  Public
router.post('/public', uploadLimiter, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a valid image file.' });
    }
    
    const filePath = req.file.path;

    // Advanced Image Validation: check file signature (magic bytes)
    const detectedMime = verifyImageMagicBytes(filePath);
    if (!detectedMime || !ALLOWED_MIME_TYPES.includes(detectedMime)) {
      // Immediate clean up of malicious/invalid file
      fs.unlinkSync(filePath);
      console.warn(`[SECURITY ALERT] Rejected spoofed/malicious public upload attempt from IP: ${req.ip}`);
      return res.status(400).json({ message: 'Invalid image content signature. Upload rejected.' });
    }
    
    // Construct the public URL for the uploaded file
    const protocol = req.protocol;
    const host = req.get('host');
    const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
    
    res.json({ imageUrl: fileUrl });
  } catch (error) {
    console.error('[PUBLIC UPLOAD] Error:', error.message);
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (e) {}
    }
    res.status(500).json({ message: 'Image upload failed.' });
  }
});

// Error handling middleware for multer
router.use((err, req, res, next) => {
  // If file was uploaded before the error was caught, make sure to clean it up
  if (req.file && req.file.path && fs.existsSync(req.file.path)) {
    try {
      fs.unlinkSync(req.file.path);
    } catch (e) {}
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File is too large. Maximum allowed size is 5MB.' });
    }
    return res.status(400).json({ message: err.message });
  } else if (err) {
    return res.status(400).json({ message: err.message });
  }
  next();
});

module.exports = router;
