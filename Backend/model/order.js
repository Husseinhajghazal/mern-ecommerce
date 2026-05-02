const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  cart: {
    type: Array,
    required: true,
  },
  shippingAddress: {
    type: Object,
    required: true,
  },
  user: {
    type: Object,
    required: true,
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    default: "Processing",
    enum: [
      "Processing",
      "Transferred to delivery partner",
      "On the way",
      "Delivered",
      "Processing refund",
      "Refund Success",
      "Refund Failed",
      "Cancelled",
    ],
  },
  paymentInfo: {
    id: {
      type: String,
    },
    status: {
      type: String,
      enum: ["Pending", "Succeeded", "Failed", "Refunded"],
      default: "Pending",
    },
    type: {
      type: String,
    },
  },
  paidAt: {
    type: Date,
    default: Date.now(),
  },
  deliveredAt: {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now(),
  },
  refundInfo: {
    requestedAt: {
      type: Date,
    },
    acceptedAt: {
      type: Date,
    },
    failedAt: {
      type: Date,
    },
    refundAmount: {
      type: Number,
    },
    reason: {
      type: String,
    },
    stockReturned: {
      type: Boolean,
      default: false,
    },
  },
});

module.exports = mongoose.model("Order", orderSchema);
