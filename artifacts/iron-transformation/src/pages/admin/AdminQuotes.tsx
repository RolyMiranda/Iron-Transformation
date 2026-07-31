import { useState } from "react";
import { useListQuotes, useUpdateQuote } from "@workspace/api-client-react";
import { Search, Eye, Filter, Image as ImageIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";

export default function AdminQuotes() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const { data: quotes, isLoading } = useListQuotes({ status: statusFilter || undefined });
  const updateQuote = useUpdateQuote();
  const queryClient = useQueryClient();

  const handleStatusChange = (id: number, newStatus: string) => {
    updateQuote.mutate(
      { id, data: { status: newStatus } },
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/quotes"] }) }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Quote Requests</h1>
          <p className="text-muted-foreground">Manage incoming fabrication inquiries.</p>
        </div>
      </div>

      <div className="bg-card border border-border">
        <div className="p-4 border-b border-border flex items-center justify-between gap-4">
          <div className="flex gap-4">
            <select 
              className="h-10 px-3 bg-background border border-border rounded-none text-xs font-bold uppercase tracking-widest outline-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="reviewed">Reviewed</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Client</th>
                <th className="px-6 py-4 font-bold">Project Info</th>
                <th className="px-6 py-4 font-bold">Est. Value</th>
                <th className="px-6 py-4 font-bold">Status</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Loading quotes...</td></tr>
              ) : quotes?.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">No quotes found.</td></tr>
              ) : (
                quotes?.map(quote => (
                  <tr key={quote.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold">{quote.customerName}</div>
                      <div className="text-xs text-muted-foreground">{quote.customerEmail}</div>
                      {quote.customerPhone && <div className="text-xs text-muted-foreground">{quote.customerPhone}</div>}
                      {quote.city && <div className="text-xs text-primary/70">{quote.city}</div>}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{quote.projectType}</div>
                      <div className="text-muted-foreground">{quote.style} • {quote.material}</div>
                      {quote.width && quote.height && (
                        <div className="text-xs text-muted-foreground mt-1">Dims: {quote.width}' x {quote.height}' ({quote.sections} sections)</div>
                      )}
                      {!!quote.imageUrls?.length && (
                        <div className="flex items-center gap-1 text-xs text-primary mt-2">
                          <ImageIcon className="w-3 h-3" /> {quote.imageUrls.length} photo{quote.imageUrls.length === 1 ? "" : "s"}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono">
                      {quote.estimatedMin && quote.estimatedMax 
                        ? `$${quote.estimatedMin.toLocaleString()} - $${quote.estimatedMax.toLocaleString()}`
                        : 'TBD'}
                    </td>
                    <td className="px-6 py-4">
                      <select 
                        value={quote.status}
                        onChange={(e) => handleStatusChange(quote.id, e.target.value)}
                        className={`text-[10px] uppercase tracking-widest font-bold px-2 py-1 outline-none border-0 ${
                          quote.status === 'pending' ? 'bg-yellow-500/10 text-yellow-500' :
                          quote.status === 'accepted' ? 'bg-green-500/10 text-green-500' :
                          quote.status === 'rejected' ? 'bg-destructive/10 text-destructive' :
                          'bg-primary/10 text-primary'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {!!quote.imageUrls?.length && (
                        <div className="flex justify-end gap-1">
                          {quote.imageUrls.slice(0, 3).map((url, index) => (
                            <a key={url} href={url} target="_blank" rel="noopener noreferrer" title={`Open photo ${index + 1}`}>
                              <img src={url} alt={`Quote photo ${index + 1}`} className="w-10 h-10 object-cover border border-border hover:border-primary" />
                            </a>
                          ))}
                        </div>
                      )}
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
