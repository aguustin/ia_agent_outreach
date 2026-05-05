import { create } from 'zustand';

export const useLeadStore = create((set, get) => ({
  leads: [],
  pagination: null,
  selectedLead: null,
  filters: { category: '', city: '', status: '' },
  activeJobs: {}, // { [jobId]: { queue, status, leadId } }

  setLeads: (leads, pagination) => set({ leads, pagination }),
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
