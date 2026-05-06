import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema(
  {
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    name: { type: String, trim: true },
  },
  { _id: false }
);

const aiAnalysisSchema = new mongoose.Schema(
  {
    summary: String,
    painPoints: [String],
    opportunities: [String],
    outreachMessage: String,
    model: String,
    generatedAt: Date,
    tokensUsed: Number,
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    // ── Identificación ──────────────────────────────────────────────────────
    // name no necesita índice propio — el compound unique {name, city} ya lo cubre como prefix
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    city: { type: String, required: true, trim: true, index: true },

    // ── Datos de contacto ───────────────────────────────────────────────────
    website: { type: String, trim: true },
    contact: contactSchema,
    address: { type: String, trim: true },

    // ── Metadata del negocio ────────────────────────────────────────────────
    description: String,
    rating: { type: Number, min: 0, max: 5 },
    reviewCount: Number,
    googleMapsUrl: String,

    // ── Fuente de datos ─────────────────────────────────────────────────────
    source: {
      type: String,
      enum: ['google_maps', 'manual', 'import', 'mock'],
      default: 'manual',
    },
    sourceId: String, // ID externo (Google Place ID, etc.)

    // ── Estado del pipeline ─────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['raw', 'scraping', 'scraped', 'analyzing', 'analyzed', 'error'],
      default: 'raw',
      index: true,
    },
    errorMessage: String,

    // ── IA ──────────────────────────────────────────────────────────────────
    aiAnalysis: aiAnalysisSchema,

    // ── Outreach ────────────────────────────────────────────────────────────
    outreachSentAt: Date,
    outreachStatus: {
      type: String,
      enum: ['pending', 'sent', 'replied', 'closed'],
      default: 'pending',
    },

    // ── Jobs internos ───────────────────────────────────────────────────────
    scrapeJobId: String,
    aiJobId: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Índice compuesto para evitar duplicados por nombre + ciudad
leadSchema.index({ name: 1, city: 1 }, { unique: true });

// Virtual: ¿tiene análisis IA completo?
leadSchema.virtual('isAnalyzed').get(function () {
  return this.status === 'analyzed' && !!this.aiAnalysis?.outreachMessage;
});

export const Lead = mongoose.model('Lead', leadSchema);
