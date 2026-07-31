import { useState } from "react";
import { useListCustomers } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Mail, Phone, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import CustomerForm, { type CustomerData } from "@/components/admin/CustomerForm";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export default function AdminCustomers() {
  const { data: customers, isLoading, refetch } = useListCustomers();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerData | null>(null);

  const closeForm = () => { setFormOpen(false); setEditing(null); refetch(); };

  const handleEdit = (c: CustomerData) => { setEditing(c); setFormOpen(true); };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete client "${name}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`${BASE}/api/customers/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        toast({ title: "Client deleted", description: `${name} has been removed.` });
        refetch();
      } else {
        toast({ title: "Error", description: "Failed to delete client.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Clients & Leads</h1>
          <p className="text-muted-foreground">Manage customer relationships.</p>
        </div>
        <Button
          onClick={() => { setEditing(null); setFormOpen(true); }}
          className="rounded-none uppercase tracking-widest text-xs font-bold gap-2"
        >
          <Plus className="w-4 h-4" /> Add Client
        </Button>
      </div>

      <div className="bg-card border border-border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Client Name</th>
                <th className="px-6 py-4 font-bold">Contact Info</th>
                <th className="px-6 py-4 font-bold">Type</th>
                <th className="px-6 py-4 font-bold">Source</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Loading customers...</td></tr>
              ) : customers?.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">No customers yet. Add your first client above.</td></tr>
              ) : (
                customers?.map(customer => (
                  <tr key={customer.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold">{customer.name}</div>
                      <div className="text-xs text-muted-foreground mt-1 truncate max-w-[200px]">{customer.address || '-'}</div>
                    </td>
                    <td className="px-6 py-4 space-y-1">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-3 h-3" /> {customer.email}
                      </div>
                      {customer.phone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="w-3 h-3" /> {customer.phone}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-[10px] uppercase tracking-widest font-bold ${
                        customer.isLead ? 'bg-yellow-500/10 text-yellow-500' : 'bg-primary/10 text-primary'
                      }`}>
                        {customer.isLead ? 'Lead' : 'Client'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="uppercase tracking-widest text-[10px] text-muted-foreground">{customer.source || '—'}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleEdit(customer as CustomerData)}
                          className="p-2 text-muted-foreground hover:text-primary transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(customer.id, customer.name)}
                          className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CustomerForm
        open={formOpen}
        onClose={closeForm}
        initialData={editing}
        onSuccess={() => { queryClient.invalidateQueries({ queryKey: ["/api/customers"] }); }}
      />
    </div>
  );
}
