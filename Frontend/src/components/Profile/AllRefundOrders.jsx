import { Button } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import React, { useEffect } from "react";
import { AiOutlineArrowRight } from "react-icons/ai";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getAllOrders } from "../../redux/actions/order";

const ORDER_STATUSES = {
  PROCESSING_REFUND: "Processing refund",
  REFUND_SUCCESS: "Refund Success",
  REFUND_FAILED: "Refund Failed",
  CANCELLED: "Cancelled",
};

const AllRefundOrders = () => {
  const dispatch = useDispatch();

  const { user } = useSelector((state) => state.user);
  const { orders } = useSelector((state) => state.order);

  useEffect(() => {
    dispatch(getAllOrders(user?._id));
  }, [dispatch, user?._id]);

  const getStatusDisplay = (status) => {
    const statusMap = {
      [ORDER_STATUSES.PROCESSING_REFUND]: "Processing Refund",
      [ORDER_STATUSES.REFUND_SUCCESS]: "Refund Success",
      [ORDER_STATUSES.REFUND_FAILED]: "Refund Failed",
      [ORDER_STATUSES.CANCELLED]: "Cancelled",
    };
    return statusMap[status] || status;
  };

  const columns = [
    { field: "id", headerName: "Order ID", minWidth: 100, flex: 0.7 },
    {
      field: "status",
      headerName: "Status",
      minWidth: 100,
      flex: 0.7,
      cellClassName: (params) => {
        if (params.formattedValue === "Refund Success") {
          return "greenColor";
        } else if (params.formattedValue === "Refund Failed") {
          return "redColor";
        } else {
          return "orangeColor";
        }
      },
    },
    {
      field: "itemsQty",
      headerName: "Items Qty",
      type: "number",
      minWidth: 100,
      flex: 0.7,
    },
    {
      field: "date",
      headerName: "Date",
      type: "number",
      minWidth: 100,
      flex: 0.8,
    },
    {
      field: " ",
      flex: 1,
      minWidth: 150,
      headerName: "",
      type: "number",
      sortable: false,
      cellClassName: "!justify-center",
      renderCell: (params) => {
        return (
          <>
            <Link to={`/user/order/${params.id}`}>
              <Button>
                <AiOutlineArrowRight size={20} />
              </Button>
            </Link>
          </>
        );
      },
    },
  ];

  const row = [];

  orders &&
    orders?.forEach((item) => {
      if (
        item.status === ORDER_STATUSES.PROCESSING_REFUND ||
        item.status === ORDER_STATUSES.REFUND_SUCCESS ||
        item.status === ORDER_STATUSES.REFUND_FAILED ||
        item.status === ORDER_STATUSES.CANCELLED
      )
        row.push({
          id: item._id,
          itemsQty: item.cart.length,
          date: item.createdAt.slice(0, 10),
          status: getStatusDisplay(item.status),
        });
    });

  return (
    <div className="800px:pl-8 pt-1 overflow-x-scroll">
      <DataGrid
        rows={row}
        columns={columns}
        pageSize={10}
        disableSelectionOnClick
        autoHeight
      />
    </div>
  );
};

export default AllRefundOrders;
