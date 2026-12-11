import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Download, Plus, Truck, UserCheck, Wrench } from "lucide-react";
import { api } from "../api/client";
import StatCard from "../components/StatCard";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";

export default function TransportPage() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [linkable, setLinkable] = useState([]);
  const [batches, setBatches] = useState([]);
  const [tab, setTab] = useState("trips");
  const [tripModal, setTripModal] = useState(false);
  const [vehModal, setVehModal] = useState(false);
  const [drvModal, setDrvModal] = useState(false);
  const [err, setErr] = useState("");

  const [tripForm, setTripForm] = useState({
    trip_date: new Date().toISOString().slice(0, 10),
    vehicle_id: "",
    driver_id: "",
    division: "coconut",
    linked_key: "",
    batch_id: "",
    pickup_location: "",
    delivery_location: "",
    distance_km: "0",
    loading_weight_kg: "0",
    unloading_weight_kg: "0",
    fuel_liters: "",
    fuel_expense: "0",
    toll_expense: "0",
    maintenance_expense: "0",
    other_expense: "0",
    transport_charge: "0",
    is_external_revenue: false,
    delivery_status: "planned",
    notes: "",
  });

  const [vehForm, setVehForm] = useState({
    registration_number: "",
    vehicle_type: "Truck",
    model_name: "",
    capacity_kg: "8000",
    fuel_type: "Diesel",
    odometer_km: "0",
    next_maintenance_km: "10000",
    next_maintenance_date: "",
  });

  const [drvForm, setDrvForm] = useState({
    name: "",
    phone: "",
    license_number: "",
    monthly_salary: "20000",
  });

  const loadData = async () => {
    const [sumRes, linkRes, batchRes] = await Promise.all([
      api.get("/transport/summary"),
      api.get("/transport/linkable-transactions"),
      api.get("/admin/batches"),
    ]);
    setData(sumRes);
    setLinkable(linkRes.transactions || []);
    setBatches(batchRes.batches || []);
  };

  useEffect(() => {
    loadData().catch((e) => setErr(e.message));
  }, []);

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      let linked_tx_type = null;
      let linked_tx_id = null;
      if (tripForm.linked_key) {
        const [lt, lid] = tripForm.linked_key.split(":");
        linked_tx_type = lt;
        linked_tx_id = Number(lid);
      }
      await api.post("/transport/trips", {
        ...tripForm,
        vehicle_id: Number(tripForm.vehicle_id),
        driver_id: Number(tripForm.driver_id),
        linked_tx_type,
        linked_tx_id,
        batch_id: tripForm.batch_id ? Number(tripForm.batch_id) : null,
      });
      setTripModal(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleCreateVehicle = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/transport/vehicles", vehForm);
      setVehModal(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleCreateDriver = async (e) => {
    e.preventDefault();
    setErr("");
    try {
      await api.post("/transport/drivers", drvForm);
      setDrvModal(false);
      await loadData();
    } catch (error) {
      setErr(error.message);
    }
  };

  const markDelivered = async (trip) => {
    await api.patch(`/transport/trips/${trip.id}/status`, {
      delivery_status: "delivered",
      unloading_weight_kg: trip.unloading_weight_kg || trip.loading_weight_kg,
    });
    await loadData();
  };

  const m = data?.metrics || {};

  const tripCols = [
    { key: "trip_code", label: "Trip Code" },
    { key: "trip_date", label: "Date" },
    { key: "division", label: "Division", render: (r) => <span className="capitalize">{r.division}</span> },
    { key: "vehicle_reg", label: "Vehicle" },
    { key: "driver_name", label: "Driver" },
    { key: "pickup_location", label: "Route", render: (r) => `${r.pickup_location} → ${r.delivery_location}` },
    { key: "loading_weight_kg", label: "Load / Unload", render: (r) => `${r.loading_weight_kg} / ${r.unloading_weight_kg} kg` },
    { key: "total_trip_expense", label: "Total Cost", render: (r) => api.formatINR(r.total_trip_expense) },
    { key: "transport_charge", label: "Charge", render: (r) => api.formatINR(r.transport_charge) },
    {
      key: "delivery_status",
      label: t("transport.status"),
      render: (r) => (
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.delivery_status === "delivered" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>
          {r.delivery_status}
        </span>
      ),
    },
    {
      key: "actions",
      label: t("app.actions"),
      sortable: false,
      render: (r) =>
        r.delivery_status !== "delivered" && r.delivery_status !== "cancelled" ? (
          <button
            onClick={() => markDelivered(r)}
            className="inline-flex items-center gap-1 rounded-lg bg-coco-50 px-2.5 py-1 text-xs font-semibold text-coco-700 hover:bg-coco-100 dark:bg-coco-950 dark:text-coco-300"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Deliver</span>
          </button>
        ) : (
          <span className="text-xs text-stone-400">Completed</span>
        ),
    },
  ];

  const vehCols = [
    { key: "registration_number", label: "Reg No." },
    { key: "vehicle_type", label: "Type" },
    { key: "model_name", label: "Model" },
    { key: "capacity_kg", label: "Capacity (kg)" },
    { key: "odometer_km", label: "Odometer (km)" },
    {
      key: "maintenance_due",
      label: "Maintenance",
      render: (r) =>
        r.maintenance_due ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
            <Wrench className="h-3 w-3" /> Due
          </span>
        ) : (
          <span className="text-xs text-emerald-600">OK</span>
        ),
    },
    { key: "status", label: "Status" },
  ];

  const drvCols = [
    { key: "name", label: "Name" },
    { key: "phone", label: "Phone" },
    { key: "license_number", label: "License" },
    { key: "monthly_salary", label: "Salary", render: (r) => api.formatINR(r.monthly_salary) },
    { key: "status", label: "Status" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-white">
            {t("transport.title")}
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("transport.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => api.downloadFile("/transport/export.csv", "transport_trips.csv")} className="btn-secondary">
            <Download className="h-4 w-4" />
            <span>{t("app.exportCsv")}</span>
          </button>
          <button onClick={() => setVehModal(true)} className="btn-secondary">
            <Plus className="h-4 w-4" />
            <span>{t("transport.addVehicle")}</span>
          </button>
          <button onClick={() => setDrvModal(true)} className="btn-secondary">
            <Plus className="h-4 w-4" />
            <span>{t("transport.addDriver")}</span>
          </button>
          <button onClick={() => setTripModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            <span>{t("transport.newTrip")}</span>
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">{err}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title={t("transport.trips")} value={m.total_trips || 0} subtitle={`${m.delivered_trips || 0} delivered • ${m.in_transit_trips || 0} in transit`} icon={Truck} accent="green" />
        <StatCard title={t("transport.fuelExpense")} value={api.formatINR(m.total_fuel_expense)} subtitle={`Toll: ${api.formatINR(m.total_toll_expense)}`} icon={Truck} accent="amber" />
        <StatCard title="Total Trip Expenses" value={api.formatINR(m.total_trip_expense)} subtitle={`Maint: ${api.formatINR(m.total_maintenance_expense)}`} icon={Wrench} badgeType="calculated" accent="rose" />
        <StatCard title={t("transport.vehicles")} value={m.total_vehicles || 0} subtitle={`${m.maintenance_due_count || 0} maintenance due • ${m.total_drivers || 0} drivers`} icon={UserCheck} accent="blue" />
      </div>

      <div className="card-surface p-5">
        <div className="mb-4 flex gap-2">
          {["trips", "vehicles", "drivers"].map((tb) => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === tb ? "bg-coco-700 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}
            >
              {t(`transport.${tb}`)}
            </button>
          ))}
        </div>
        {tab === "trips" && <DataTable columns={tripCols} rows={data?.trips || []} />}
        {tab === "vehicles" && <DataTable columns={vehCols} rows={data?.vehicles || []} />}
        {tab === "drivers" && <DataTable columns={drvCols} rows={data?.drivers || []} />}
      </div>

      {/* New Trip Modal */}
      <Modal open={tripModal} onClose={() => setTripModal(false)} title={t("transport.newTrip")} maxWidth="max-w-2xl">
        <form onSubmit={handleCreateTrip} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input type="date" required value={tripForm.trip_date} onChange={(e) => setTripForm({ ...tripForm, trip_date: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Vehicle</label>
              <select required value={tripForm.vehicle_id} onChange={(e) => setTripForm({ ...tripForm, vehicle_id: e.target.value })} className="input-field">
                <option value="">Select vehicle...</option>
                {(data?.vehicles || []).map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.vehicle_type})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Driver</label>
              <select required value={tripForm.driver_id} onChange={(e) => setTripForm({ ...tripForm, driver_id: e.target.value })} className="input-field">
                <option value="">Select driver...</option>
                {(data?.drivers || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Business Division</label>
              <select value={tripForm.division} onChange={(e) => setTripForm({ ...tripForm, division: e.target.value })} className="input-field">
                <option value="coconut">Coconut Business</option>
                <option value="copra">Copra Business</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.linkedTx")}</label>
              <select value={tripForm.linked_key} onChange={(e) => setTripForm({ ...tripForm, linked_key: e.target.value })} className="input-field">
                <option value="">None / Standalone</option>
                {linkable.map((l) => (
                  <option key={`${l.linked_tx_type}:${l.linked_tx_id}`} value={`${l.linked_tx_type}:${l.linked_tx_id}`}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Traceable Batch (optional)</label>
              <select value={tripForm.batch_id} onChange={(e) => setTripForm({ ...tripForm, batch_id: e.target.value })} className="input-field">
                <option value="">Auto from Linked Tx</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batch_code} ({b.category_code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.pickup")}</label>
              <input type="text" required value={tripForm.pickup_location} onChange={(e) => setTripForm({ ...tripForm, pickup_location: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.delivery")}</label>
              <input type="text" required value={tripForm.delivery_location} onChange={(e) => setTripForm({ ...tripForm, delivery_location: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Distance (km)</label>
              <input type="number" step="0.1" value={tripForm.distance_km} onChange={(e) => setTripForm({ ...tripForm, distance_km: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.loadingWeight")}</label>
              <input type="number" step="0.1" value={tripForm.loading_weight_kg} onChange={(e) => setTripForm({ ...tripForm, loading_weight_kg: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.unloadingWeight")}</label>
              <input type="number" step="0.1" value={tripForm.unloading_weight_kg} onChange={(e) => setTripForm({ ...tripForm, unloading_weight_kg: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Fuel (Litres)</label>
              <input type="number" step="0.1" placeholder="Opt." value={tripForm.fuel_liters} onChange={(e) => setTripForm({ ...tripForm, fuel_liters: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.fuelExpense")}</label>
              <input type="number" step="0.01" value={tripForm.fuel_expense} onChange={(e) => setTripForm({ ...tripForm, fuel_expense: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.tollExpense")}</label>
              <input type="number" step="0.01" value={tripForm.toll_expense} onChange={(e) => setTripForm({ ...tripForm, toll_expense: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.maintExpense")}</label>
              <input type="number" step="0.01" value={tripForm.maintenance_expense} onChange={(e) => setTripForm({ ...tripForm, maintenance_expense: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t("transport.transportCharge")}</label>
              <input type="number" step="0.01" value={tripForm.transport_charge} onChange={(e) => setTripForm({ ...tripForm, transport_charge: e.target.value })} className="input-field" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={tripForm.is_external_revenue}
                onChange={(e) => setTripForm({ ...tripForm, is_external_revenue: e.target.checked })}
              />
              <span>External client transport revenue (count separately in combined revenue)</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setTripModal(false)} className="btn-secondary">{t("app.cancel")}</button>
              <button type="submit" className="btn-primary">{t("app.save")}</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Vehicle Modal */}
      <Modal open={vehModal} onClose={() => setVehModal(false)} title={t("transport.addVehicle")}>
        <form onSubmit={handleCreateVehicle} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Registration Number</label>
              <input required value={vehForm.registration_number} onChange={(e) => setVehForm({ ...vehForm, registration_number: e.target.value })} className="input-field" placeholder="TN-41-XY-1234" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Type</label>
              <select value={vehForm.vehicle_type} onChange={(e) => setVehForm({ ...vehForm, vehicle_type: e.target.value })} className="input-field">
                <option value="Truck">Truck</option>
                <option value="Mini Lorry">Mini Lorry</option>
                <option value="Pickup">Pickup</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Capacity (kg)</label>
              <input type="number" value={vehForm.capacity_kg} onChange={(e) => setVehForm({ ...vehForm, capacity_kg: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Odometer (km)</label>
              <input type="number" value={vehForm.odometer_km} onChange={(e) => setVehForm({ ...vehForm, odometer_km: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVehModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>

      {/* Driver Modal */}
      <Modal open={drvModal} onClose={() => setDrvModal(false)} title={t("transport.addDriver")}>
        <form onSubmit={handleCreateDriver} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Driver Name</label>
            <input required value={drvForm.name} onChange={(e) => setDrvForm({ ...drvForm, name: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Phone</label>
              <input required value={drvForm.phone} onChange={(e) => setDrvForm({ ...drvForm, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">License Number</label>
              <input required value={drvForm.license_number} onChange={(e) => setDrvForm({ ...drvForm, license_number: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDrvModal(false)} className="btn-secondary">{t("app.cancel")}</button>
            <button type="submit" className="btn-primary">{t("app.save")}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
