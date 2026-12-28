import { getDB } from "../../config/db.js";

const EMPTY_OPERATOR_TOTALS = {
  totalAppointments: 0,
  completedAppointments: 0,
  pendingAppointments: 0,
  confirmedAppointments: 0,
  inProgressAppointments: 0,
  cancelledAppointments: 0,
  paidAppointments: 0,
  totalRevenue: 0,
};

export async function aggregateOperatorAnalytics(doctorId) {
  const db = getDB();
  const id = String(doctorId);

  const appointmentAggregation = await db
    .collection("appointments")
    .aggregate([
      { $match: { doctorId: id } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalAppointments: { $sum: 1 },
                completedAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
                },
                pendingAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] },
                },
                confirmedAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Confirmed"] }, 1, 0] },
                },
                inProgressAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "In-Progress"] }, 1, 0] },
                },
                cancelledAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] },
                },
                paidAppointments: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, 1, 0] },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [
                      { $eq: ["$paymentStatus", "Paid"] },
                      { $ifNull: ["$consultationFee", 0] },
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalAppointments: 1,
                completedAppointments: 1,
                pendingAppointments: 1,
                confirmedAppointments: 1,
                inProgressAppointments: 1,
                cancelledAppointments: 1,
                paidAppointments: 1,
                totalRevenue: { $round: ["$totalRevenue", 2] },
              },
            },
          ],
          monthlyVolume: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m",
                    date: { $ifNull: ["$paidAt", "$createdAt"] },
                  },
                },
                count: { $sum: 1 },
                revenue: {
                  $sum: {
                    $cond: [
                      { $eq: ["$paymentStatus", "Paid"] },
                      { $ifNull: ["$consultationFee", 0] },
                      0,
                    ],
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
            {
              $project: {
                _id: 0,
                month: "$_id",
                count: 1,
                revenue: { $round: ["$revenue", 2] },
              },
            },
          ],
          statusBreakdown: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } },
            { $sort: { count: -1 } },
          ],
          recentAppointments: [
            { $sort: { createdAt: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 0,
                bookingRef: 1,
                patientName: 1,
                slotDate: 1,
                slotTime: 1,
                status: 1,
                paymentStatus: 1,
                consultationFee: 1,
              },
            },
          ],
        },
      },
    ])
    .toArray();

  const reviewAggregation = await db
    .collection("reviews")
    .aggregate([
      { $match: { doctorId: id } },
      {
        $group: {
          _id: null,
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          averageRating: { $round: ["$averageRating", 2] },
          reviewCount: 1,
        },
      },
    ])
    .toArray();

  const facet = appointmentAggregation[0] || {};
  const totals = facet.totals?.[0] || { ...EMPTY_OPERATOR_TOTALS };

  return {
    ...totals,
    monthlyVolume: facet.monthlyVolume || [],
    statusBreakdown: facet.statusBreakdown || [],
    recentAppointments: facet.recentAppointments || [],
    averageRating: reviewAggregation[0]?.averageRating ?? 0,
    reviewCount: reviewAggregation[0]?.reviewCount ?? 0,
  };
}

export async function aggregateAdminAnalytics() {
  const db = getDB();

  const appointmentAggregation = await db
    .collection("appointments")
    .aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalAppointments: { $sum: 1 },
                activeAppointments: {
                  $sum: {
                    $cond: [
                      { $in: ["$status", ["Pending", "Confirmed", "In-Progress"]] },
                      1,
                      0,
                    ],
                  },
                },
                completedAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
                },
                cancelledAppointments: {
                  $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] },
                },
                paidTransactions: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, 1, 0] },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [
                      { $eq: ["$paymentStatus", "Paid"] },
                      { $ifNull: ["$consultationFee", 0] },
                      0,
                    ],
                  },
                },
                averageConsultationFee: {
                  $avg: {
                    $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$consultationFee", null],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalAppointments: 1,
                activeAppointments: 1,
                completedAppointments: 1,
                cancelledAppointments: 1,
                paidTransactions: 1,
                totalRevenue: { $round: ["$totalRevenue", 2] },
                averageConsultationFee: { $round: ["$averageConsultationFee", 2] },
              },
            },
          ],
          monthlyRevenue: [
            { $match: { paymentStatus: "Paid" } },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m",
                    date: { $ifNull: ["$paidAt", "$createdAt"] },
                  },
                },
                revenue: { $sum: "$consultationFee" },
                transactions: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
            {
              $project: {
                _id: 0,
                month: "$_id",
                revenue: { $round: ["$revenue", 2] },
                transactions: 1,
              },
            },
          ],
          topSpecialties: [
            {
              $group: {
                _id: "$department",
                appointments: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
                },
                revenue: {
                  $sum: {
                    $cond: [
                      { $eq: ["$paymentStatus", "Paid"] },
                      { $ifNull: ["$consultationFee", 0] },
                      0,
                    ],
                  },
                },
              },
            },
            { $sort: { revenue: -1, appointments: -1 } },
            { $limit: 6 },
            {
              $project: {
                _id: 0,
                department: { $ifNull: ["$_id", "General Medicine"] },
                appointments: 1,
                completed: 1,
                revenue: { $round: ["$revenue", 2] },
              },
            },
          ],
          statusBreakdown: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } },
            { $sort: { count: -1 } },
          ],
        },
      },
    ])
    .toArray();

  const usersByRole = await db
    .collection("user")
    .aggregate([
      { $group: { _id: { $ifNull: ["$role", "patient"] }, count: { $sum: 1 } } },
      { $project: { _id: 0, role: "$_id", count: 1 } },
      { $sort: { count: -1 } },
    ])
    .toArray();

  const doctorStatsAgg = await db
    .collection("doctors")
    .aggregate([
      {
        $group: {
          _id: null,
          totalDoctors: { $sum: 1 },
          verifiedDoctors: {
            $sum: { $cond: [{ $eq: ["$verified", true] }, 1, 0] },
          },
          pendingDoctors: {
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
          },
          suspendedDoctors: {
            $sum: { $cond: [{ $eq: ["$status", "suspended"] }, 1, 0] },
          },
          averageRating: { $avg: "$rating" },
        },
      },
      {
        $project: {
          _id: 0,
          totalDoctors: 1,
          verifiedDoctors: 1,
          pendingDoctors: 1,
          suspendedDoctors: 1,
          averageRating: { $round: ["$averageRating", 2] },
        },
      },
    ])
    .toArray();

  const [departmentCount, openTicketCount] = await Promise.all([
    db.collection("departments").countDocuments(),
    db.collection("contact").countDocuments({ status: { $in: ["open", "in_progress"] } }),
  ]);

  const facet = appointmentAggregation[0] || {};
  const totals = facet.totals?.[0] || {
    totalAppointments: 0,
    activeAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
    paidTransactions: 0,
    totalRevenue: 0,
    averageConsultationFee: 0,
  };

  return {
    ...totals,
    totalUsers: usersByRole.reduce((sum, item) => sum + item.count, 0),
    usersByRole,
    monthlyRevenue: facet.monthlyRevenue || [],
    topSpecialties: facet.topSpecialties || [],
    statusBreakdown: facet.statusBreakdown || [],
    totalDoctors: doctorStatsAgg[0]?.totalDoctors ?? 0,
    verifiedDoctors: doctorStatsAgg[0]?.verifiedDoctors ?? 0,
    pendingDoctors: doctorStatsAgg[0]?.pendingDoctors ?? 0,
    suspendedDoctors: doctorStatsAgg[0]?.suspendedDoctors ?? 0,
    averageRating: doctorStatsAgg[0]?.averageRating ?? 0,
    totalDepartments: departmentCount,
    openTickets: openTicketCount,
  };
}
