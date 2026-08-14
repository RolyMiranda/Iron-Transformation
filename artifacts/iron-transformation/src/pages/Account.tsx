import { useState } from "react";
import { Link } from "wouter";
import { User, Package, FileText, MessageSquare, LogOut, ChevronRight, Clock, CheckCircle, Wrench, Ruler, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/hooks/useSEO";

const PROJECT_STAGES = [
  { id: "quoted", label: "Quoted", icon: FileText },
  { id: "deposit", label: "Deposit Paid", icon: DollarSign },
  { id: "measuring", label: "Measurement Scheduled", icon: Ruler },
  { id: "fabricating", label: "In Fabrication", icon: Wrench },
  { id: "installed", label: "Installed", icon: CheckCircle },
];

// Mock data — replace with real API data when auth is wired up
const MOCK_PROJECTS = [
  {
    id: 1,
    name: "Staircase Railing — Main Residence",
    type: "Railing",
    date: "June 15, 2026",
    status: "fabricating",
    estimatedCompletion: "Aug 10, 2026",
    amount: 4800,
    depositPaid: 1200,
    imageUrl: "/images/railing-staircase-01.jpg",
  },
  {
    id: 2,
    name: "Driveway Gate — Lakewood Estates",
    type: "Gate",
    date: "May 3, 2026",
    status: "installed",
    estimatedCompletion: "Jul 2, 2026",
    amount: 7200,
    depositPaid: 7200,
    imageUrl: "/images/gate-entrance-01.jpg",
  },
];

const MOCK_ORDERS = [
  { id: "ORD-001", name: "House Number Plate (Set of 4)", date: "Jul 1, 2026", status: "shipped", total: 340 },
];

export default function Account() {
  useSEO({ title: "Account", noindex: true });
  const [tab, setTab] = useState<"projects" | "orders" | "profile">("projects");

  const tabs = [
    { id: "projects" as const, label: "My Projects", icon: Wrench },
    { id: "orders" as const, label: "Orders", icon: Package },
    { id: "profile" as const, label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen bg-background pt-32 pb-20">
      <div className="container mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="flex items-start justify-between mb-12 gap-6">
          <div>
            <h1 className="text-5xl font-display font-bold uppercase tracking-tighter mb-2">My Account</h1>
            <p className="text-muted-foreground">Welcome back, <strong>John Carter</strong></p>
          </div>
          <button className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest font-bold mt-2">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border mb-10">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-6 py-4 text-xs uppercase tracking-widest font-bold border-b-2 transition-colors ${
                tab === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {/* PROJECTS TAB */}
        {tab === "projects" && (
          <div className="space-y-8">
            {MOCK_PROJECTS.length === 0 ? (
              <div className="text-center py-20 border border-border bg-card">
                <p className="text-muted-foreground mb-6">No custom projects yet.</p>
                <Link href="/quote">
                  <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold">
                    Start a Quote
                  </Button>
                </Link>
              </div>
            ) : MOCK_PROJECTS.map(project => {
              const currentStageIdx = PROJECT_STAGES.findIndex(s => s.id === project.status);
              return (
                <div key={project.id} className="bg-card border border-border overflow-hidden">
                  <div className="flex flex-col md:flex-row">
                    <div className="w-full md:w-48 h-48 md:h-auto shrink-0 bg-secondary">
                      <img src={project.imageUrl} alt={project.name} width={800} height={600} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 p-8">
                      <div className="flex justify-between items-start mb-4 gap-4">
                        <div>
                          <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{project.type} · {project.date}</div>
                          <h3 className="text-2xl font-display font-bold uppercase tracking-tight">{project.name}</h3>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Total</div>
                          <div className="font-bold text-lg">${project.amount.toLocaleString()}</div>
                          <div className="text-xs text-muted-foreground">Deposit: ${project.depositPaid.toLocaleString()}</div>
                        </div>
                      </div>

                      {/* Progress tracker */}
                      <div className="mt-6">
                        <div className="flex items-center gap-0 overflow-x-auto">
                          {PROJECT_STAGES.map((stage, i) => {
                            const isDone = i <= currentStageIdx;
                            const isCurrent = i === currentStageIdx;
                            const Icon = stage.icon;
                            return (
                              <div key={stage.id} className="flex items-center flex-1 min-w-0">
                                <div className={`flex flex-col items-center shrink-0 ${isDone ? "text-primary" : "text-muted-foreground/30"}`}>
                                  <div className={`w-8 h-8 flex items-center justify-center border-2 transition-colors ${
                                    isCurrent ? "border-primary bg-primary/20 text-primary" :
                                    isDone ? "border-primary/50 bg-primary/10 text-primary" :
                                    "border-border bg-background"
                                  }`}>
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <span className={`text-[9px] uppercase tracking-widest font-bold mt-1 text-center leading-tight max-w-[60px] ${isCurrent ? "text-primary" : isDone ? "text-primary/70" : "text-muted-foreground/40"}`}>
                                    {stage.label}
                                  </span>
                                </div>
                                {i < PROJECT_STAGES.length - 1 && (
                                  <div className={`flex-1 h-[2px] mx-2 transition-colors ${isDone && i < currentStageIdx ? "bg-primary/40" : "bg-border"}`} />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {project.status !== "installed" && (
                        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="w-4 h-4 text-primary" />
                          Estimated completion: <strong className="text-foreground">{project.estimatedCompletion}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="text-center pt-4">
              <Link href="/quote">
                <Button variant="outline" className="rounded-none h-12 px-8 border-border uppercase tracking-widest text-xs font-bold">
                  Start a New Project <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === "orders" && (
          <div className="space-y-4">
            {MOCK_ORDERS.map(order => (
              <div key={order.id} className="flex items-center justify-between bg-card border border-border p-6 gap-6">
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{order.id} · {order.date}</div>
                  <h3 className="font-bold text-lg">{order.name}</h3>
                </div>
                <div className="flex items-center gap-8">
                  <div className={`text-xs uppercase tracking-widest font-bold px-3 py-1 border ${
                    order.status === "shipped" ? "border-green-500/50 text-green-500 bg-green-500/10" :
                    "border-primary/50 text-primary bg-primary/10"
                  }`}>
                    {order.status}
                  </div>
                  <span className="font-bold text-lg shrink-0">${order.total.toLocaleString()}</span>
                </div>
              </div>
            ))}
            {MOCK_ORDERS.length === 0 && (
              <div className="text-center py-20 border border-border bg-card text-muted-foreground">
                No orders yet. <Link href="/catalog" className="text-primary hover:underline">Browse the catalog</Link>.
              </div>
            )}
            <div className="pt-4">
              <Link href="/track-order">
                <Button variant="outline" className="rounded-none h-12 px-8 border-border uppercase tracking-widest text-xs font-bold">
                  Track a Shop order <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* PROFILE TAB */}
        {tab === "profile" && (
          <div className="max-w-lg space-y-6">
            {[
              { label: "Full Name", value: "John Carter" },
              { label: "Email Address", value: "john.carter@email.com" },
              { label: "Phone Number", value: "+1 813 797 2316" },
            ].map(({ label, value }) => (
              <div key={label} className="space-y-2">
                <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">{label}</label>
                <div className="h-14 flex items-center px-4 bg-card border border-border text-foreground font-medium">{value}</div>
              </div>
            ))}
            <Button className="rounded-none h-12 px-8 bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest text-xs font-bold mt-4">
              Edit Profile
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
