import { create } from 'zustand';

export const useLeadStore = create((set, get) => ({
  leads: [],
  pagination: null,
  selectedLead: null,
  filters: { category: '', city: '', status: '', outreachStatus: '' },
  activeJobs: {}, // { [jobId]: { queue, status, leadId } }

  setLeads: (leads, pagination) =>
    set((state) => ({
      leads,
      pagination,
      // Si el modal está abierto, sincroniza con los datos frescos del fetch
      selectedLead: state.selectedLead
        ? (leads.find((l) => l._id === state.selectedLead._id) ?? state.selectedLead)
        : null,
    })),
  setSelectedLead: (lead) => set({ selectedLead: lead }),
  setFilters: (filters) => set({ filters: { ...get().filters, ...filters } }),

  updateLead: (id, data) =>
    set((state) => ({
      leads: state.leads.map((l) => (l._id === id ? { ...l, ...data } : l)),
      selectedLead: state.selectedLead?._id === id ? { ...state.selectedLead, ...data } : state.selectedLead,
    })),

  removeLead: (id) =>
    set((state) => ({
      leads: state.leads.filter((l) => l._id !== id),
      selectedLead: state.selectedLead?._id === id ? null : state.selectedLead,
    })),

  addJob: (jobId, meta) =>
    set((state) => ({ activeJobs: { ...state.activeJobs, [jobId]: { ...meta, status: 'queued' } } })),

  updateJob: (jobId, update) =>
    set((state) => ({
      activeJobs: { ...state.activeJobs, [jobId]: { ...state.activeJobs[jobId], ...update } },
    })),

  removeJob: (jobId) =>
    set((state) => {
      const { [jobId]: _, ...rest } = state.activeJobs;
      return { activeJobs: rest };
    }),
}));
