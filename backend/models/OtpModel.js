import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    trim: true,
    default: ""
  },
  tempPassword: {
    type: String, // Storing raw or hashed temp password (hashed is better)
    required: true
  },
  emailOtp: {
    type: String,
    required: true
  },
  mobileOtp: {
    type: String
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  mobileVerified: {
    type: Boolean,
    default: false
  },
  countryCode: {
    type: String,
    required: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 } // TTL index: document will be deleted when expiresAt is reached
  }
}, { timestamps: true });

export default mongoose.model('OtpModel', otpSchema);
