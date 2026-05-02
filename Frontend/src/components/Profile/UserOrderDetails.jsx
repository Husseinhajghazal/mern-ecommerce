import React, { useEffect, useState } from "react";
import styles from "../../styles/styles";
import { BsFillBagFill } from "react-icons/bs";
import { useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getAllOrders } from "../../redux/actions/order";

import ReviewForm from "./ReviewForm";
import { AnimatePresence } from "framer-motion";
import { AiOutlineComment } from "react-icons/ai";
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

const UserOrderDetails = () => {
  const { orders } = useSelector((state) => state.order);
  const { user } = useSelector((state) => state.user);
  const dispatch = useDispatch();

  const [selectedItem, setSelectedItem] = useState({});
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const { id } = useParams();

  useEffect(() => {
    dispatch(getAllOrders(user?._id));
  }, [dispatch, user?._id]);

  const data = orders && orders.find((order) => order._id === id);

  const refundHandler = async () => {
    if (isLoading) return;

    if (!data) {
      toast.error("Order not found.");
      return;
    }

    if (data.status === ORDER_STATUSES.PROCESSING_REFUND) {
      toast.error("Refund request is already in process.");
      return;
    }

    if (data.status === ORDER_STATUSES.REFUND_SUCCESS) {
      toast.error("Refund has already been processed.");
      return;
    }

    if (data.status === ORDER_STATUSES.CANCELLED) {
      toast.error("Order has already been cancelled.");
      return;
    }

    if (data.status !== ORDER_STATUSES.DELIVERED) {
      toast.error("Refund can only be requested for delivered orders.");
      return;
    }

    setIsLoading(true);

    try {
      await axios.put(
        `https://ecommerce-server-ajsh.onrender.com/order/refund/${id}`,
        {},
        {
          headers: {
            Authorization: localStorage.getItem("token"),
          },
        }
      );
      toast.success("Your request is waiting for the seller's acceptance.");
      dispatch(getAllOrders(user?._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to request refund.");
    } finally {
      setIsLoading(false);
    }
  };

  const cancelOrderHandler = async () => {
    if (isLoading) return;

    if (!data) {
      toast.error("Order not found.");
      return;
    }

    if (data.status !== ORDER_STATUSES.PROCESSING) {
      toast.error("Only processing orders can be cancelled.");
      return;
    }

    setIsLoading(true);

    try {
      await axios.put(
        `https://ecommerce-server-ajsh.onrender.com/order/cancel/${id}`,
        {},
        {
          headers: {
            Authorization: localStorage.getItem("token"),
          },
        }
      );
      toast.success("Order cancelled successfully.");
      dispatch(getAllOrders(user?._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to cancel order.");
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

  return (
    <div className={`py-4 min-h-screen ${styles.section}`}>
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center">
          <BsFillBagFill size={30} color="#f27a1a" />
          <h1 className="pl-2 text-[25px]">Order Details</h1>
        </div>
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
              {data?.status === "Delivered" && (
                <div
                  onClick={() => {
                    setOpen(!open);
                    setSelectedItem(item);
                  }}
                  className="text-[#e94560] bg-[#FCE1E6] text-center p-2 cursor-pointer rounded-[5px]"
                >
                  <AiOutlineComment />
                </div>
              )}
            </div>
          );
        })}
      <AnimatePresence>
        {open && (
          <ReviewForm open={open} setOpen={setOpen} data={selectedItem} />
        )}
      </AnimatePresence>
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
      <div className="w-full 800px:flex">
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
        <div className="w-full 800px:w-[40%]">
          <h4 className="pt-3 text-[20px] font-[600]">Order Info:</h4>
          <h4 className="text-[20px]">
            Status: {data ? getStatusDisplay(data.status) : ""}
          </h4>
          {data?.refundInfo?.requestedAt && (
            <h4 className="text-[16px] text-[#00000084]">
              Refund Requested: {data.refundInfo.requestedAt?.slice(0, 10)}
            </h4>
          )}
        </div>
      </div>
      {data?.status === ORDER_STATUSES.PROCESSING && (
        <>
          <br />
          <br />
          <button
            type="button"
            onClick={cancelOrderHandler}
            disabled={isLoading}
            className={`${styles.button} bg-gray-500 hover:bg-gray-300 ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            {isLoading ? "Processing..." : "Cancel Order"}
          </button>
        </>
      )}
      {data?.status === ORDER_STATUSES.DELIVERED && (
        <>
          <br />
          <br />
          <button
            type="button"
            onClick={refundHandler}
            disabled={isLoading}
            className={`${styles.button} bg-red-500 hover:bg-red-300 ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            {isLoading ? "Processing..." : "Request Refund"}
          </button>
        </>
      )}
      {data?.status === ORDER_STATUSES.REFUND_FAILED && (
        <>
          <br />
          <br />
          <div className="p-4 bg-red-100 rounded-lg">
            <p className="text-red-700">
              Refund failed. Please contact support or try again.
            </p>
          </div>
          <button
            type="button"
            onClick={refundHandler}
            disabled={isLoading}
            className={`${styles.button} bg-red-500 hover:bg-red-300 mt-4 ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            {isLoading ? "Processing..." : "Request Refund Again"}
          </button>
        </>
      )}
    </div>
  );
};

export default UserOrderDetails;
