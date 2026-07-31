import { useListOrders, useUpdateOrderStatus } from "@workspace/api-client-react";
import { Eye, Star } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function createReviewRequest(order: any) {
  try {
    await fetch(`${BASE}/api/review-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        orderId: order.id,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      }),
    });
  } catch {
    // non-blocking
  }
}

export default function AdminOrders() {
  const { data: orders, isLoading } = useListOrders();
  const updateOrder = useUpdateOrderStatus();
  const queryClient = useQueryClient();

  const handleStatusChange = (order: any, newStatus: string) => {
    updateOrder.mutate(
      { id: order.id, data: { status: newStatus } },
      {
        onSuccess: (updated) => {
          queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
          // Trigger review request 24h after installation
          if (newStatus === "installed") {
            createReviewRequest(updated ?? order);
          }
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Active Orders</h1>
          <p className="text-muted-foreground">Track fabrication and installation pipeline.</p>
        </div>
      </div>

      <div className="bg-card border border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Order / Client</th>
                <th className="px-6 py-4 font-bold">Value / Balance</th>
                <th className="px-6 py-4 font-bold">Status Pipeline</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">Loading orders...</td></tr>
              ) : orders?.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">No orders found.</td></tr>
              ) : (
                orders?.map(order => (
                  <tr key={order.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold">ORD-{String(order.id).padStart(4, '0')}</div>
                      <div className="text-primary font-bold text-xs uppercase tracking-widest mt-1">{order.customerName}</div>
                      <div className="text-muted-foreground mt-1">{order.city || order.address || 'No address'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold">${order.total?.toLocaleString() || 0}</div>
                      <div className="text-xs text-muted-foreground mt-1">Due: ${order.balanceDue?.toLocaleString() || 0}</div>
                    </td>
                    <td className="px-6 py-4">
                      <select 
                        value={order.status}
                        onChange={(e) => handleStatusChange(order, e.target.value)}
                        className={`text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 outline-none border-0 ${
                          order.status === 'installed' ? 'bg-secondary text-muted-foreground' : 'bg-primary/10 text-primary border border-primary/20'
                        }`}
                      >
                        <option value="quoted">Quoted</option>
                        <option value="deposit-paid">Deposit Paid</option>
                        <option value="measurement-scheduled">Measurement Scheduled</option>
                        <option value="in-fabrication">In Fabrication</option>
                        <option value="ready-for-install">Ready For Install</option>
                        <option value="installed">Installed</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="p-2 text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                        <Eye className="w-4 h-4" /> Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
