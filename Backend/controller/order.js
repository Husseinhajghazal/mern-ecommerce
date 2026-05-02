const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const Order = require("../model/order");
const Product = require("../model/product");
const Event = require("../model/event");
const ErrorHandler = require("../utils/ErrorHandler");

const ORDER_STATUSES = {
  PROCESSING: "Processing",
  TRANSFERRED: "Transferred to delivery partner",
  ON_THE_WAY: "On the way",
  DELIVERED: "Delivered",
  PROCESSING_REFUND: "Processing refund",
  REFUND_SUCCESS: "Refund Success",
  REFUND_FAILED: "Refund Failed",
  CANCELLED: "Cancelled",
};

const PAYMENT_STATUSES = {
  PENDING: "Pending",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  REFUNDED: "Refunded",
};

const isValidStatusTransition = (currentStatus, newStatus) => {
  const validTransitions = {
    [ORDER_STATUSES.PROCESSING]: [
      ORDER_STATUSES.TRANSFERRED,
      ORDER_STATUSES.CANCELLED,
    ],
    [ORDER_STATUSES.TRANSFERRED]: [
      ORDER_STATUSES.ON_THE_WAY,
    ],
    [ORDER_STATUSES.ON_THE_WAY]: [
      ORDER_STATUSES.DELIVERED,
    ],
    [ORDER_STATUSES.DELIVERED]: [
      ORDER_STATUSES.PROCESSING_REFUND,
    ],
    [ORDER_STATUSES.PROCESSING_REFUND]: [
      ORDER_STATUSES.REFUND_SUCCESS,
      ORDER_STATUSES.REFUND_FAILED,
    ],
    [ORDER_STATUSES.REFUND_SUCCESS]: [],
    [ORDER_STATUSES.REFUND_FAILED]: [
      ORDER_STATUSES.PROCESSING_REFUND,
    ],
    [ORDER_STATUSES.CANCELLED]: [],
  };

  return validTransitions[currentStatus]?.includes(newStatus) || false;
};

const returnStock = async (cartItems, session = null) => {
  for (const item of cartItems) {
    const product = session
      ? await Product.findById(item._id).session(session)
      : await Product.findById(item._id);

    if (product) {
      product.stock += item.qty;
      product.sold_out = Math.max(0, (product.sold_out || 0) - item.qty);
      await product.save(session ? { session } : {});
    } else {
      const event = session
        ? await Event.findById(item._id).session(session)
        : await Event.findById(item._id);
      if (event) {
        event.stock += item.qty;
        event.sold_out = Math.max(0, (event.sold_out || 0) - item.qty);
        await event.save(session ? { session } : {});
      }
    }
  }
};

const deductStock = async (cartItems) => {
  for (const item of cartItems) {
    const product = await Product.findById(item._id);

    if (product) {
      if (product.stock < item.qty) {
        throw new Error(`Product ${product.name} has insufficient stock.`);
      }
      product.stock -= item.qty;
      product.sold_out = (product.sold_out || 0) + item.qty;
      await product.save();
    } else {
      const event = await Event.findById(item._id);
      if (event) {
        if (event.stock < item.qty) {
          throw new Error(`Event ${event.name} has insufficient stock.`);
        }
        event.stock -= item.qty;
        event.sold_out = (event.sold_out || 0) + item.qty;
        await event.save();
      }
    }
  }
};

const processRefund = async (order) => {
  if (order.paymentInfo?.id?.includes("simulate_failure")) {
    return {
      success: false,
      error: "Simulated refund failure for testing",
    };
  }

  return {
    success: true,
    refundId: `refund_${Date.now()}`,
  };
};

const CreateOreder = catchAsyncErrors(async (req, res, next) => {
  try {
    const { cart, shippingAddress, user, totalPrice, paymentInfo } = req.body;

    const shopItemsMap = new Map();

    for (const item of cart) {
      const shopId = item.shopId;
      if (!shopItemsMap.has(shopId)) {
        shopItemsMap.set(shopId, []);
      }
      shopItemsMap.get(shopId).push(item);
    }

    const orders = [];

    for (const [shopId, items] of shopItemsMap) {
      const order = await Order.create({
        cart: items,
        shippingAddress,
        user,
        totalPrice,
        paymentInfo: {
          ...paymentInfo,
          status: paymentInfo.status || PAYMENT_STATUSES.PENDING,
        },
      });
      orders.push(order);
    }

    res.status(201).json({
      success: true,
      orders,
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const getAllOrders = catchAsyncErrors(async (req, res, next) => {
  try {
    const orders = await Order.find({ "user._id": req.params.userId }).sort({
      createdAt: -1,
    });

    res.status(201).json({
      success: true,
      orders,
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const getAllOrdersOfShop = catchAsyncErrors(async (req, res, next) => {
  try {
    const orders = await Order.find({ "cart.shopId": req.params.shopId }).sort({
      createdAt: -1,
    });

    res.status(201).json({
      success: true,
      orders,
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const UpdateOrderStatus = catchAsyncErrors(async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return next(new ErrorHandler("Order not found with this id.", 400));
    }

    const newStatus = req.body.status;
    const currentStatus = order.status;

    if (!isValidStatusTransition(currentStatus, newStatus)) {
      return next(
        new ErrorHandler(
          `Cannot transition order from "${currentStatus}" to "${newStatus}".`,
          400
        )
      );
    }

    if (newStatus === ORDER_STATUSES.TRANSFERRED) {
      await deductStock(order.cart);
    }

    if (newStatus === ORDER_STATUSES.DELIVERED) {
      order.deliveredAt = Date.now();
      order.paymentInfo.status = PAYMENT_STATUSES.SUCCEEDED;
    }

    order.status = newStatus;
    await order.save();

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const requestRefund = catchAsyncErrors(async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return next(new ErrorHandler("Order not found with this id.", 400));
    }

    if (order.user._id.toString() !== req.user._id.toString()) {
      return next(
        new ErrorHandler("You are not authorized to request refund for this order.", 403)
      );
    }

    const currentStatus = order.status;
    const newStatus = ORDER_STATUSES.PROCESSING_REFUND;

    if (
      currentStatus === ORDER_STATUSES.PROCESSING_REFUND ||
      currentStatus === ORDER_STATUSES.REFUND_SUCCESS ||
      currentStatus === ORDER_STATUSES.CANCELLED
    ) {
      return next(
        new ErrorHandler(
          `Cannot request refund for order with status "${currentStatus}".`,
          400
        )
      );
    }

    if (currentStatus !== ORDER_STATUSES.DELIVERED) {
      return next(
        new ErrorHandler(
          "Refund can only be requested for delivered orders.",
          400
        )
      );
    }

    order.status = newStatus;
    order.refundInfo = {
      ...order.refundInfo,
      requestedAt: Date.now(),
      refundAmount: order.totalPrice,
      stockReturned: false,
    };

    await order.save();

    res.status(200).json({
      success: true,
      order,
      message: "Refund request submitted successfully.",
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const acceptRefund = catchAsyncErrors(async (req, res, next) => {
  const session = await Order.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(req.params.id).session(session);

    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return next(new ErrorHandler("Order not found with this id.", 400));
    }

    const hasShopItems = order.cart.some(
      (item) => item.shopId === req.seller._id.toString()
    );

    if (!hasShopItems) {
      await session.abortTransaction();
      session.endSession();
      return next(
        new ErrorHandler("You are not authorized to process refund for this order.", 403)
      );
    }

    const currentStatus = order.status;

    if (currentStatus !== ORDER_STATUSES.PROCESSING_REFUND) {
      await session.abortTransaction();
      session.endSession();
      return next(
        new ErrorHandler(
          `Cannot accept refund for order with status "${currentStatus}".`,
          400
        )
      );
    }

    if (order.refundInfo?.stockReturned) {
      await session.abortTransaction();
      session.endSession();
      return next(
        new ErrorHandler("Stock has already been returned for this order.", 400)
      );
    }

    const refundResult = await processRefund(order);

    if (refundResult.success) {
      await returnStock(order.cart, session);

      order.status = ORDER_STATUSES.REFUND_SUCCESS;
      order.paymentInfo.status = PAYMENT_STATUSES.REFUNDED;
      order.refundInfo = {
        ...order.refundInfo,
        acceptedAt: Date.now(),
        stockReturned: true,
        refundAmount: order.totalPrice,
      };

      await order.save({ session });
      await session.commitTransaction();
      session.endSession();

      res.status(200).json({
        success: true,
        order,
        message: "Refund processed successfully.",
      });
    } else {
      await session.abortTransaction();
      session.endSession();

      return next(
        new ErrorHandler("Refund processing failed. Please try again.", 400)
      );
    }
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    return next(new ErrorHandler(error.message, 500));
  }
});

const cancelOrder = catchAsyncErrors(async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return next(new ErrorHandler("Order not found with this id.", 400));
    }

    if (order.user._id.toString() !== req.user._id.toString()) {
      return next(
        new ErrorHandler("You are not authorized to cancel this order.", 403)
      );
    }

    const currentStatus = order.status;

    if (currentStatus !== ORDER_STATUSES.PROCESSING) {
      return next(
        new ErrorHandler(
          `Cannot cancel order with status "${currentStatus}". Only processing orders can be cancelled.`,
          400
        )
      );
    }

    order.status = ORDER_STATUSES.CANCELLED;
    order.refundInfo = {
      ...order.refundInfo,
      requestedAt: Date.now(),
      refundAmount: order.totalPrice,
      stockReturned: false,
    };

    if (
      order.paymentInfo.status === PAYMENT_STATUSES.SUCCEEDED ||
      order.paymentInfo.status === PAYMENT_STATUSES.PENDING
    ) {
      const refundResult = await processRefund(order);

      if (refundResult.success) {
        order.paymentInfo.status = PAYMENT_STATUSES.REFUNDED;
        order.refundInfo.acceptedAt = Date.now();
      } else {
        order.refundInfo.failedAt = Date.now();
      }
    }

    await order.save();

    res.status(200).json({
      success: true,
      order,
      message: "Order cancelled successfully.",
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

const rejectRefund = catchAsyncErrors(async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return next(new ErrorHandler("Order not found with this id.", 400));
    }

    const hasShopItems = order.cart.some(
      (item) => item.shopId === req.seller._id.toString()
    );

    if (!hasShopItems) {
      return next(
        new ErrorHandler("You are not authorized to reject refund for this order.", 403)
      );
    }

    const currentStatus = order.status;

    if (currentStatus !== ORDER_STATUSES.PROCESSING_REFUND) {
      return next(
        new ErrorHandler(
          `Cannot reject refund for order with status "${currentStatus}".`,
          400
        )
      );
    }

    order.status = ORDER_STATUSES.DELIVERED;
    order.refundInfo = {
      ...order.refundInfo,
      failedAt: Date.now(),
    };

    await order.save();

    res.status(200).json({
      success: true,
      order,
      message: "Refund request rejected.",
    });
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
});

exports.CreateOreder = CreateOreder;
exports.getAllOrders = getAllOrders;
exports.getAllOrdersOfShop = getAllOrdersOfShop;
exports.UpdateOrderStatus = UpdateOrderStatus;
exports.requestRefund = requestRefund;
exports.acceptRefund = acceptRefund;
exports.cancelOrder = cancelOrder;
exports.rejectRefund = rejectRefund;
