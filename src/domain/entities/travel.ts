import { Schema, model, Document } from 'mongoose';
import { ObjectId } from 'mongodb';

// Example Travel entity with MongoDB integration
export interface ITravel extends Document {
  _id: ObjectId;
  title: string;
  description: string;
  location: string;
  price: number;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
}

const TravelSchema = new Schema<ITravel>({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    required: true,
    trim: true,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  images: [{
    type: String,
    validate: {
      validator: function(v: string) {
        return /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp)$/i.test(v);
      },
      message: 'Invalid image URL format',
    },
  }],
}, {
  timestamps: true,
});

// Create indexes for better performance
TravelSchema.index({ title: 'text', description: 'text', location: 'text' });
TravelSchema.index({ location: 1 });
TravelSchema.index({ price: 1 });
TravelSchema.index({ createdAt: -1 });

export const TravelModel = model<ITravel>('Travel', TravelSchema);
