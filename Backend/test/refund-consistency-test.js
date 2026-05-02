const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

process.on("uncaughtException", (err) => {
  console.log(`Error: ${err.message}`);
  console.log(err.stack);
});

if (process.env.NODE_ENV !== "PRODUCTION") {
  require("dotenv").config({
    path: "config/.env",
  });
}

const Order = require("../model/order");
const Product = require("../model/product");
const User = require("../model/user");
const Shop = require("../model/shop");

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

class MockResponse {
  constructor() {
    this.statusCode = 200;
    this.data = null;
  }

  status(code) {
    this.statusCode = code;
    return this;
  }

  json(data) {
    this.data = data;
    return this;
  }
}

class MockNext {
  constructor() {
    this.error = null;
  }

  fn(error) {
    this.error = error;
    return this;
  }
}

const generateToken = (id, isSeller = false) => {
  return jwt.sign({ id }, process.env.JWT_SECRET_KEY || "YOUR_SECRET_KEY", {
    expiresIn: process.env.JWT_EXPIRES || "7d",
  });
};

const createTestData = async () => {
  console.log("Creating test data...");

  const user1 = await User.create({
    name: "Test User 1",
    email: "user1@test.com",
    password: "password123",
  });

  const user2 = await User.create({
    name: "Test User 2",
    email: "user2@test.com",
    password: "password123",
  });

  const shop1 = await Shop.create({
    name: "Test Shop 1",
    email: "shop1@test.com",
    password: "password123",
    address: "123 Test St",
    phoneNumber: "1234567890",
    zipCode: "12345",
    avatar: "test_avatar_url",
    avatarId: "test_avatar_id",
  });

  const shop2 = await Shop.create({
    name: "Test Shop 2",
    email: "shop2@test.com",
    password: "password123",
    address: "456 Test Ave",
    phoneNumber: "0987654321",
    zipCode: "54321",
    avatar: "test_avatar_url_2",
    avatarId: "test_avatar_id_2",
  });

  const product1 = await Product.create({
    name: "Test Product 1",
    description: "Test product description",
    category: "Test Category",
    discountPrice: 100,
    stock: 50,
    shopId: shop1._id.toString(),
    shop: {
      _id: shop1._id,
      name: shop1.name,
    },
    sold_out: 0,
  });

  const product2 = await Product.create({
    name: "Test Product 2",
    description: "Test product description 2",
    category: "Test Category",
    discountPrice: 200,
    stock: 30,
    shopId: shop2._id.toString(),
    shop: {
      _id: shop2._id,
      name: shop2.name,
    },
    sold_out: 0,
  });

  const orderUser1 = await Order.create({
    cart: [
      {
        _id: product1._id,
        name: product1.name,
        qty: 2,
        price: product1.discountPrice,
        shopId: shop1._id.toString(),
        shop: {
          _id: shop1._id,
          name: shop1.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: user1._id,
      name: user1.name,
      email: user1.email,
    },
    totalPrice: 200,
    status: ORDER_STATUSES.DELIVERED,
    paymentInfo: {
      id: "test_payment_id",
      status: PAYMENT_STATUSES.SUCCEEDED,
      type: "card",
    },
    paidAt: Date.now(),
    deliveredAt: Date.now(),
  });

  const orderProcessing = await Order.create({
    cart: [
      {
        _id: product1._id,
        name: product1.name,
        qty: 1,
        price: product1.discountPrice,
        shopId: shop1._id.toString(),
        shop: {
          _id: shop1._id,
          name: shop1.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: user1._id,
      name: user1.name,
      email: user1.email,
    },
    totalPrice: 100,
    status: ORDER_STATUSES.PROCESSING,
    paymentInfo: {
      id: "test_payment_id_2",
      status: PAYMENT_STATUSES.PENDING,
      type: "card",
    },
    paidAt: Date.now(),
  });

  const orderProcessingRefund = await Order.create({
    cart: [
      {
        _id: product1._id,
        name: product1.name,
        qty: 3,
        price: product1.discountPrice,
        shopId: shop1._id.toString(),
        shop: {
          _id: shop1._id,
          name: shop1.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: user1._id,
      name: user1.name,
      email: user1.email,
    },
    totalPrice: 300,
    status: ORDER_STATUSES.PROCESSING_REFUND,
    paymentInfo: {
      id: "test_payment_id_3",
      status: PAYMENT_STATUSES.SUCCEEDED,
      type: "card",
    },
    paidAt: Date.now(),
    deliveredAt: Date.now(),
    refundInfo: {
      requestedAt: Date.now(),
      refundAmount: 300,
      stockReturned: false,
    },
  });

  const orderShop2 = await Order.create({
    cart: [
      {
        _id: product2._id,
        name: product2.name,
        qty: 1,
        price: product2.discountPrice,
        shopId: shop2._id.toString(),
        shop: {
          _id: shop2._id,
          name: shop2.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: user1._id,
      name: user1.name,
      email: user1.email,
    },
    totalPrice: 200,
    status: ORDER_STATUSES.PROCESSING_REFUND,
    paymentInfo: {
      id: "test_payment_id_4",
      status: PAYMENT_STATUSES.SUCCEEDED,
      type: "card",
    },
    paidAt: Date.now(),
    deliveredAt: Date.now(),
    refundInfo: {
      requestedAt: Date.now(),
      refundAmount: 200,
      stockReturned: false,
    },
  });

  console.log("Test data created successfully.");

  return {
    user1,
    user2,
    shop1,
    shop2,
    product1,
    product2,
    orderUser1,
    orderProcessing,
    orderProcessingRefund,
    orderShop2,
  };
};

const cleanupTestData = async () => {
  console.log("Cleaning up test data...");
  await User.deleteMany({ email: { $regex: /@test\.com$/ } });
  await Shop.deleteMany({ email: { $regex: /@test\.com$/ } });
  await Product.deleteMany({ name: { $regex: /^Test Product/ } });
  await Order.deleteMany({ "user.email": { $regex: /@test\.com$/ } });
  console.log("Test data cleaned up.");
};

const testUnauthorizedBuyerRefund = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 1: 无权限买家申请退款");
  console.log("========================================");

  const { user2, orderUser1 } = testData;

  const req = {
    params: { id: orderUser1._id },
    user: user2,
  };

  const res = new MockResponse();
  const next = new MockNext();

  try {
    const orderController = require("../controller/order");
    await orderController.requestRefund(req, res, next.fn.bind(next));

    if (next.error && next.error.statusCode === 403) {
      console.log("✅ PASS: 无权限买家被正确拒绝");
      console.log(`   错误信息: ${next.error.message}`);
      return true;
    } else {
      console.log("❌ FAIL: 无权限买家未被正确拒绝");
      console.log(`   响应状态: ${res.statusCode}`);
      console.log(`   错误: ${next.error ? next.error.message : "无错误"}`);
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    return false;
  }
};

const testUnauthorizedBuyerCancel = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 2: 无权限买家取消订单");
  console.log("========================================");

  const { user2, orderProcessing } = testData;

  const req = {
    params: { id: orderProcessing._id },
    user: user2,
  };

  const res = new MockResponse();
  const next = new MockNext();

  try {
    const orderController = require("../controller/order");
    await orderController.cancelOrder(req, res, next.fn.bind(next));

    if (next.error && next.error.statusCode === 403) {
      console.log("✅ PASS: 无权限买家被正确拒绝");
      console.log(`   错误信息: ${next.error.message}`);
      return true;
    } else {
      console.log("❌ FAIL: 无权限买家未被正确拒绝");
      console.log(`   响应状态: ${res.statusCode}`);
      console.log(`   错误: ${next.error ? next.error.message : "无错误"}`);
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    return false;
  }
};

const testUnauthorizedSellerAcceptRefund = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 3: 非本店卖家接受退款");
  console.log("========================================");

  const { shop2, orderProcessingRefund } = testData;

  const req = {
    params: { id: orderProcessingRefund._id },
    seller: shop2,
  };

  const res = new MockResponse();
  const next = new MockNext();

  try {
    const orderController = require("../controller/order");
    await orderController.acceptRefund(req, res, next.fn.bind(next));

    if (next.error && next.error.statusCode === 403) {
      console.log("✅ PASS: 非本店卖家被正确拒绝");
      console.log(`   错误信息: ${next.error.message}`);
      return true;
    } else {
      console.log("❌ FAIL: 非本店卖家未被正确拒绝");
      console.log(`   响应状态: ${res.statusCode}`);
      console.log(`   错误: ${next.error ? next.error.message : "无错误"}`);
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    return false;
  }
};

const testUnauthorizedSellerRejectRefund = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 4: 非本店卖家拒绝退款");
  console.log("========================================");

  const { shop2, orderProcessingRefund } = testData;

  const req = {
    params: { id: orderProcessingRefund._id },
    seller: shop2,
  };

  const res = new MockResponse();
  const next = new MockNext();

  try {
    const orderController = require("../controller/order");
    await orderController.rejectRefund(req, res, next.fn.bind(next));

    if (next.error && next.error.statusCode === 403) {
      console.log("✅ PASS: 非本店卖家被正确拒绝");
      console.log(`   错误信息: ${next.error.message}`);
      return true;
    } else {
      console.log("❌ FAIL: 非本店卖家未被正确拒绝");
      console.log(`   响应状态: ${res.statusCode}`);
      console.log(`   错误: ${next.error ? next.error.message : "无错误"}`);
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    return false;
  }
};

const testDuplicateAcceptRefund = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 5: 重复接受退款");
  console.log("========================================");

  const { shop1, product1 } = testData;

  const orderForDuplicateTest = await Order.create({
    cart: [
      {
        _id: product1._id,
        name: product1.name,
        qty: 2,
        price: product1.discountPrice,
        shopId: shop1._id.toString(),
        shop: {
          _id: shop1._id,
          name: shop1.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: testData.user1._id,
      name: testData.user1.name,
      email: testData.user1.email,
    },
    totalPrice: 200,
    status: ORDER_STATUSES.PROCESSING_REFUND,
    paymentInfo: {
      id: "test_payment_dup",
      status: PAYMENT_STATUSES.SUCCEEDED,
      type: "card",
    },
    paidAt: Date.now(),
    deliveredAt: Date.now(),
    refundInfo: {
      requestedAt: Date.now(),
      refundAmount: 200,
      stockReturned: false,
    },
  });

  const productBefore = await Product.findById(product1._id);
  console.log(`   初始库存: ${productBefore.stock}`);
  console.log(`   初始已售: ${productBefore.sold_out}`);

  const req1 = {
    params: { id: orderForDuplicateTest._id },
    seller: shop1,
  };

  const res1 = new MockResponse();
  const next1 = new MockNext();

  try {
    const orderController = require("../controller/order");
    await orderController.acceptRefund(req1, res1, next1.fn.bind(next1));

    if (res1.statusCode === 200 && res1.data && res1.data.success) {
      console.log("✅ 第一次接受退款成功");
    } else {
      console.log("❌ 第一次接受退款失败");
      console.log(`   错误: ${next1.error ? next1.error.message : "无错误"}`);
      return false;
    }

    const productAfterFirst = await Product.findById(product1._id);
    console.log(`   第一次退款后库存: ${productAfterFirst.stock}`);
    console.log(`   第一次退款后已售: ${productAfterFirst.sold_out}`);

    const expectedStockAfterFirst = productBefore.stock + 2;
    if (productAfterFirst.stock !== expectedStockAfterFirst) {
      console.log("❌ 库存计算不正确");
      console.log(`   预期: ${expectedStockAfterFirst}, 实际: ${productAfterFirst.stock}`);
      return false;
    }

    const req2 = {
      params: { id: orderForDuplicateTest._id },
      seller: shop1,
    };

    const res2 = new MockResponse();
    const next2 = new MockNext();

    await orderController.acceptRefund(req2, res2, next2.fn.bind(next2));

    if (next2.error) {
      console.log("✅ 第二次接受退款被正确拒绝");
      console.log(`   错误信息: ${next2.error.message}`);
    } else {
      console.log("❌ 第二次接受退款未被拒绝，可能导致库存重复增加");
    }

    const productAfterSecond = await Product.findById(product1._id);
    console.log(`   第二次尝试后库存: ${productAfterSecond.stock}`);
    console.log(`   第二次尝试后已售: ${productAfterSecond.sold_out}`);

    if (productAfterSecond.stock === expectedStockAfterFirst) {
      console.log("✅ PASS: 库存未重复增加");
      return true;
    } else {
      console.log("❌ FAIL: 库存被重复增加");
      console.log(`   预期: ${expectedStockAfterFirst}, 实际: ${productAfterSecond.stock}`);
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    console.log(error.stack);
    return false;
  }
};

const testRefundFailedStatusNotChanged = async (testData) => {
  console.log("\n========================================");
  console.log("TEST 6: 退款失败时所有状态都应该回滚");
  console.log("========================================");

  const { shop1, product1 } = testData;

  const orderForFailTest = await Order.create({
    cart: [
      {
        _id: product1._id,
        name: product1.name,
        qty: 2,
        price: product1.discountPrice,
        shopId: shop1._id.toString(),
        shop: {
          _id: shop1._id,
          name: shop1.name,
        },
      },
    ],
    shippingAddress: {
      address: "123 Test St",
      city: "Test City",
      zipCode: "12345",
      country: "Test Country",
    },
    user: {
      _id: testData.user1._id,
      name: testData.user1.name,
      email: testData.user1.email,
    },
    totalPrice: 200,
    status: ORDER_STATUSES.PROCESSING_REFUND,
    paymentInfo: {
      id: "test_payment_simulate_failure",
      status: PAYMENT_STATUSES.SUCCEEDED,
      type: "card",
    },
    paidAt: Date.now(),
    deliveredAt: Date.now(),
    refundInfo: {
      requestedAt: Date.now(),
      refundAmount: 200,
      stockReturned: false,
    },
  });

  const orderBefore = await Order.findById(orderForFailTest._id);
  const productBefore = await Product.findById(product1._id);

  console.log(`   初始订单状态: ${orderBefore.status}`);
  console.log(`   初始支付状态: ${orderBefore.paymentInfo.status}`);
  console.log(`   初始 stockReturned: ${orderBefore.refundInfo?.stockReturned}`);
  console.log(`   初始库存: ${productBefore.stock}`);

  const req = {
    params: { id: orderForFailTest._id },
    seller: shop1,
  };

  const res = new MockResponse();
  const next = new MockNext();

  try {
    delete require.cache[require.resolve("../controller/order")];
    const orderController = require("../controller/order");
    await orderController.acceptRefund(req, res, next.fn.bind(next));

    if (next.error) {
      console.log(`   ✅ 退款被正确拒绝，错误信息: ${next.error.message}`);
    } else {
      console.log(`   ❌ 退款意外成功`);
    }

    const orderAfter = await Order.findById(orderForFailTest._id);
    const productAfter = await Product.findById(product1._id);

    console.log(`   退款后订单状态: ${orderAfter.status}`);
    console.log(`   退款后支付状态: ${orderAfter.paymentInfo.status}`);
    console.log(`   退款后 stockReturned: ${orderAfter.refundInfo?.stockReturned}`);
    console.log(`   退款后库存: ${productAfter.stock}`);

    let allPassed = true;

    if (orderAfter.status !== ORDER_STATUSES.PROCESSING_REFUND) {
      console.log(`   ❌ FAIL: 订单状态被改变了! 预期: ${ORDER_STATUSES.PROCESSING_REFUND}, 实际: ${orderAfter.status}`);
      allPassed = false;
    } else {
      console.log(`   ✅ PASS: 订单状态保持不变`);
    }

    if (orderAfter.paymentInfo.status !== PAYMENT_STATUSES.SUCCEEDED) {
      console.log(`   ❌ FAIL: 支付状态被改变了! 预期: ${PAYMENT_STATUSES.SUCCEEDED}, 实际: ${orderAfter.paymentInfo.status}`);
      allPassed = false;
    } else {
      console.log(`   ✅ PASS: 支付状态保持不变`);
    }

    if (orderAfter.refundInfo?.stockReturned !== false) {
      console.log(`   ❌ FAIL: stockReturned 被改变了! 预期: false, 实际: ${orderAfter.refundInfo?.stockReturned}`);
      allPassed = false;
    } else {
      console.log(`   ✅ PASS: stockReturned 保持为 false`);
    }

    if (productAfter.stock !== productBefore.stock) {
      console.log(`   ❌ FAIL: 库存被改变了! 预期: ${productBefore.stock}, 实际: ${productAfter.stock}`);
      allPassed = false;
    } else {
      console.log(`   ✅ PASS: 库存保持不变`);
    }

    if (allPassed) {
      console.log("\n✅ 所有检查通过: 退款失败时所有变更都正确回滚了");
      return true;
    } else {
      console.log("\n❌ 部分检查失败: 存在数据不一致问题");
      return false;
    }
  } catch (error) {
    console.log("❌ FAIL: 测试执行出错");
    console.log(`   错误: ${error.message}`);
    console.log(error.stack);
    return false;
  }
};

const runAllTests = async () => {
  console.log("========================================");
  console.log("退款一致性验证测试");
  console.log("========================================");

  let testData = null;
  let results = [];

  try {
    console.log("\nConnecting to database...");
    await mongoose.connect(process.env.MONGODB_URL || "mongodb://localhost:27017/ecommerce", {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Database connected.");

    testData = await createTestData();

    results.push(await testUnauthorizedBuyerRefund(testData));
    results.push(await testUnauthorizedBuyerCancel(testData));
    results.push(await testUnauthorizedSellerAcceptRefund(testData));
    results.push(await testUnauthorizedSellerRejectRefund(testData));
    results.push(await testDuplicateAcceptRefund(testData));
    results.push(await testRefundFailedStatusNotChanged(testData));
  } catch (error) {
    console.log("\n❌ 测试执行出错:");
    console.log(error.message);
    console.log(error.stack);
  } finally {
    if (testData) {
      await cleanupTestData();
    }

    await mongoose.disconnect();
    console.log("\nDatabase disconnected.");

    console.log("\n========================================");
    console.log("测试总结");
    console.log("========================================");
    const passed = results.filter((r) => r === true).length;
    const total = results.length;
    console.log(`通过: ${passed}/${total}`);

    if (passed === total) {
      console.log("\n✅ 所有测试通过!");
    } else {
      console.log("\n❌ 部分测试失败，请检查代码。");
    }
  }
};

runAllTests();
