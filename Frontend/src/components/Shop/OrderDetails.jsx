import React, { useEffect, useState } from "react";
import styles from "../../styles/styles";
import { BsFillBagFill } from "react-icons/bs";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getAllOrdersOfShop } from "../../redux/actions/order";

import axios from "axios";
import { toast } from "react-toastify";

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

const OrderDetails = () => {
  const { orders } = useSelector((state) => state.order);
  const { seller } = useSelector((state) => state.seller);
  const dispatch = useDispatch();
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { id } = useParams();

  useEffect(() => {
    dispatch(getAllOrdersOfShop(seller?._id));
  }, [dispatch, seller?._id]);

  const data = orders && orders.find((order) => order._id === id);

  useEffect(() => {
    if (data) {
      setStatus(data.status);
    }
  }, [data]);

  const orderUpdateHandler = async () => {
    if (isLoading || !status) return;

    if (!data) {
      toast.error("Order not found.");
      return;
    }

    if (
      data.status === ORDER_STATUSES.PROCESSING_REFUND ||
      data.status === ORDER_STATUSES.REFUND_SUCCESS ||
      data.status === ORDER_STATUSES.REFUND_FAILED ||
      data.status === ORDER_STATUSES.CANCELLED
    ) {
      toast.error("Cannot update order status for refund or cancelled orders.");
      return;
    }

    setIsLoading(true);

    try {
      await axios.put(
        `https://ecommerce-server-ajsh.onrender.com/order/update-order-status/${id}`,
        { status },
        {
          headers: {
            Authorization: localStorage.getItem("seller-token"),
          },
        }
      );
      toast.success("Order status update succeeded.");
      dispatch(getAllOrdersOfShop(seller._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update order status.");
    } finally {
      setIsLoading(false);
    }
  };

  const acceptRefundHandler = async () => {
    if (isLoading) return;

    if (!data) {
      toast.error("Order not found.");
      return;
    }

    if (data.status !== ORDER_STATUSES.PROCESSING_REFUND) {
      toast.error("Refund is not in processing status.");
      return;
    }

    if (data.refundInfo?.stockReturned) {
      toast.error("Stock has already been returned for this order.");
      return;
    }

    setIsLoading(true);

    try {
      await axios.put(
        `https://ecommerce-server-ajsh.onrender.com/order/accept-refund/${id}`,
        {},
        {
          headers: {
            Authorization: localStorage.getItem("seller-token"),
          },
        }
      );
      toast.success("Refund accepted successfully.");
      dispatch(getAllOrdersOfShop(seller._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to accept refund.");
    } finally {
      setIsLoading(false);
    }
  };

  const rejectRefundHandler = async () => {
    if (isLoading) return;

    if (!data) {
      toast.error("Order not found.");
      return;
    }

    if (data.status !== ORDER_STATUSES.PROCESSING_REFUND) {
      toast.error("Refund is not in processing status.");
      return;
    }

    setIsLoading(true);

    try {
      await axios.put(
        `https://ecommerce-server-ajsh.onrender.com/order/reject-refund/${id}`,
        {},
        {
          headers: {
            Authorization: localStorage.getItem("seller-token"),
          },
        }
      );
      toast.success("Refund rejected.");
      dispatch(getAllOrdersOfShop(seller._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reject refund.");
    } finally {
      setIsLoading(false);
    }
  };

  let myPrice = 0;

  const getStatusDisplay = (status) => {
    const statusMap = {
      [ORDER_STATUSES.PROCESSING]: "Processing",
      [ORDER_STATUSES.TRANSFERRED]: "Transferred to delivery partner",
      [ORDER_STATUSES.ON_THE_WAY]: "On the way",
      [ORDER_STATUSES.DELIVERED]: "Delivered",
      [ORDER_STATUSES.PROCESSING_REFUND]: "Processing Refund",
      [ORDER_STATUSES.REFUND_SUCCESS]: "Refund Success",
      [ORDER_STATUSES.REFUND_FAILED]: "Refund Failed",
      [ORDER_STATUSES.CANCELLED]: "Cancelled",
    };
    return statusMap[status] || status;
  };

  const getPaymentStatusDisplay = (paymentStatus) => {
    const statusMap = {
      Pending: "Pending",
      Succeeded: "Succeeded",
      Failed: "Failed",
      Refunded: "Refunded",
    };
    return statusMap[paymentStatus] || paymentStatus;
  };

  const isRefundRelated = (status) => {
    return [
      ORDER_STATUSES.PROCESSING_REFUND,
      ORDER_STATUSES.REFUND_SUCCESS,
      ORDER_STATUSES.REFUND_FAILED,
    ].includes(status);
  };

  const isTerminalStatus = (status) => {
    return [
      ORDER_STATUSES.DELIVERED,
      ORDER_STATUSES.REFUND_SUCCESS,
      ORDER_STATUSES.REFUND_FAILED,
      ORDER_STATUSES.CANCELLED,
    ].includes(status);
  };

  const getAvailableStatusOptions = () => {
    if (!data) return [];

    const allStatuses = [
      ORDER_STATUSES.PROCESSING,
      ORDER_STATUSES.TRANSFERRED,
      ORDER_STATUSES.ON_THE_WAY,
      ORDER_STATUSES.DELIVERED,
    ];

    const currentIndex = allStatuses.indexOf(data.status);
    if (currentIndex === -1) return [];

    return allStatuses.slice(currentIndex);
  };

  const getRefundStatusOptions = () => {
    if (!data) return [];

    if (data.status === ORDER_STATUSES.PROCESSING_REFUND) {
      return [ORDER_STATUSES.PROCESSING_REFUND, ORDER_STATUSES.REFUND_SUCCESS];
    }

    if (data.status === ORDER_STATUSES.REFUND_SUCCESS) {
      return [ORDER_STATUSES.REFUND_SUCCESS];
    }

    return [data.status];
  };

  return (
    <div className={`py-4 min-h-screen ${styles.section}`}>
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center">
          <BsFillBagFill size={30} color="#f27a1a" />
          <h1 className="pl-2 text-[25px]">Order Details</h1>
        </div>
        <Link to="/dashboard/orders">
          <div
            className={`${styles.button} !bg-[#f27a1a54] !rounded-[4px] !text-[#f27a1a] font-[600] !h-[45px] text-[18px]`}
          >
            Order List
          </div>
        </Link>
      </div>
      <div className="w-full flex items-center justify-between pt-6">
        <h5 className="text-[#00000084]">
          Order Id: <span>#{data?._id?.slice(0, 8)}</span>
        </h5>
        <h5 className="text-[#00000084]">
          Date: <span>{data?.createdAt?.slice(0, 10)}</span>
        </h5>
      </div>
      <br />
      <br />
      {data &&
        data?.cart.map((item, index) => {
          myPrice += item.discountPrice * item.qty;
          return (
            <div key={index} className="w-full flex items-start mb-5">
              <div className="w-[80px] h-[80px]">
                <img
                  src={`${item?.images[0]}`}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="w-full">
                <h5 className="pl-3 800px:text-[20px]">{item.name}</h5>
                <h5 className="pl-3 800px:text-[20px] text-[#00000091]">
                  {item.discountPrice}$ x {item.qty}
                </h5>
              </div>
            </div>
          );
        })}
      <div className="border-t w-full text-right">
        <h5 className="pt-3 text-[18px]">
          Total Price: <strong>{myPrice}$</strong>
        </h5>
        {data?.refundInfo?.refundAmount && (
          <h5 className="pt-2 text-[16px] text-red-500">
            Refund Amount: <strong>{data.refundInfo.refundAmount}$</strong>
          </h5>
        )}
      </div>
      <br />
      <br />
      <div className="w-full 800px:flex items-center">
        <div className="w-full 800px:w-[60%]">
          <h4 className="pt-3 text-[20px] font-[600]">Shipping Address:</h4>
          <h4 className="text-[20px]">
            {data?.shippingAddress.country} / {data?.shippingAddress.state}
          </h4>
          <h4 className="text-[20px]">
            {data?.shippingAddress.address} / {data?.shippingAddress.zipCode}
          </h4>
          <h4 className="text-[20px]">{data?.user?.name}</h4>
          <h4 className="text-[20px]">{data?.user?.phoneNumber}</h4>
        </div>
        <div className="w-full 800px:w-[40%]">
          <h4 className="pt-3 text-[20px] font-[600]">Payment Info:</h4>
          <h4 className="text-[20px]">type: {data?.paymentInfo?.type}</h4>
          <h4 className="text-[20px]">
            Status:{" "}
            {data?.paymentInfo?.status
              ? getPaymentStatusDisplay(data?.paymentInfo?.status)
              : "Not Paid"}
          </h4>
        </div>
      </div>
      <br />
      <br />
      <h4 className="pt-3 text-[20px] font-[600]">Order Status:</h4>
      <div className="flex mt-2 items-center flex-wrap gap-2">
        {data?.status === ORDER_STATUSES.PROCESSING_REFUND ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-[16px]">Current Status: </span>
              <span className="font-semibold text-orange-600">
                {getStatusDisplay(data?.status)}
              </span>
            </div>
            <div className="flex gap-2 mt-2 w-full">
              <button
                type="button"
                onClick={acceptRefundHandler}
                disabled={isLoading}
                className={`${styles.button} !bg-green-500 hover:!bg-green-600 !text-white ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                {isLoading ? "Processing..." : "Accept Refund"}
              </button>
              <button
                type="button"
                onClick={rejectRefundHandler}
                disabled={isLoading}
                className={`${styles.button} !bg-red-500 hover:!bg-red-600 !text-white ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                {isLoading ? "Processing..." : "Reject Refund"}
              </button>
            </div>
          </>
        ) : data?.status === ORDER_STATUSES.REFUND_SUCCESS ||
          data?.status === ORDER_STATUSES.REFUND_FAILED ||
          data?.status === ORDER_STATUSES.CANCELLED ? (
          <div className="flex items-center gap-2">
            <span className="text-[16px]">Status: </span>
            <span
              className={`font-semibold ${data?.status === ORDER_STATUSES.REFUND_SUCCESS ? "text-green-600" : data?.status === ORDER_STATUSES.REFUND_FAILED ? "text-red-600" : "text-gray-600"}`}
            >
              {getStatusDisplay(data?.status)}
            </span>
          </div>
        ) : (
          <>
            <select
              className="!h-[45px] pl-2"
              value={status || data?.status || ""}
              onChange={(e) => setStatus(e.target.value)}
              disabled={isLoading || isTerminalStatus(data?.status)}
            >
              {getAvailableStatusOptions().map((option, index) => (
                <option value={option} key={index}>
                  {getStatusDisplay(option)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={orderUpdateHandler}
              disabled={isLoading || isTerminalStatus(data?.status) || status === data?.status}
              className={`${styles.button} !bg-[#f27a1a54] !rounded-[4px] !text-[#f27a1a] font-[600] !h-[45px] text-[12px] 800px:text-[16px] ${isLoading || isTerminalStatus(data?.status) || status === data?.status ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {isLoading ? "Processing..." : "Update Status"}
            </button>
          </>
        )}
      </div>
      {data?.refundInfo?.stockReturned && (
        <div className="mt-4 p-3 bg-green-100 rounded-lg">
          <p className="text-green-700 text-sm">
            Stock has been returned to inventory.
          </p>
        </div>
      )}
    </div>
  );
};

export default OrderDetails;
