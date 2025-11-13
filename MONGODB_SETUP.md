# MongoDB Integration Setup

This project now includes MongoDB integration using both the native MongoDB driver and Mongoose ODM.

## Features

- **Dual Connection Support**: Both MongoDB native driver and Mongoose
- **Environment-based Configuration**: Local and GCP or AWS Secret Manager support
- **Connection Management**: Singleton pattern with health checks
- **Type Safety**: Full TypeScript support
- **Error Handling**: Comprehensive error handling and logging

## Configuration

### Environment Variables

Add these variables to your `.env` file:

```env
# MongoDB Configuration
MONGO_URL=mongodb://localhost:27017/takibo-dev
MONGO_DATABASE=takibo-dev
LOCAL=true

# GCP or AWS Configuration (for production)
SECRET_MANAGER_MONGO=
SECRET_MANAGER_MONGO_KEY=
SECRET_MANAGER_MONGO_DATABASE=
```

### Local Development

For local development, set `LOCAL=true` and provide the `MONGO_URL`:

```env
LOCAL=true
MONGO_URL=mongodb://localhost:27017/takibo-dev
MONGO_DATABASE=takibo-dev
```

### Production (AWS Secret Manager)

For production, set `LOCAL=false` and configure AWS Secret Manager:

```env
LOCAL=false
SECRET_MANAGER_MONGO=your-secret-arn
SECRET_MANAGER_MONGO_KEY=your-secret-key
SECRET_MANAGER_MONGO_DATABASE=your-database-name
```

## Usage

### Database Service

The `DatabaseService` provides a singleton instance for managing MongoDB connections:

```typescript
import { connectionPromise, database, ObjectId } from './infrastructure/services/database-connection';

// Initialize connection
await connectionPromise({
  mongoUri: 'mongodb://localhost:27017/takibo-dev',
  dbName: 'takibo-dev',
});

// Get database connection
const db = database.getConnection();

// Get Mongoose connection
const mongoose = database.getMongooseConnection();

// Create ObjectId
const id = ObjectId();

// Health check
const isHealthy = await database.healthCheck();
```

### Repository Pattern

Use the repository pattern for data access:

```typescript
import { TravelRepository } from './infrastructure/repositories/travel-repository';

const travelRepo = new TravelRepository();

// Create
const travel = await travelRepo.create({
  title: 'Beautiful Beach',
  description: 'Amazing beach destination',
  location: 'Thailand',
  price: 500,
  images: ['image1.jpg', 'image2.jpg'],
});

// Find
const foundTravel = await travelRepo.findById(travel._id.toString());

// Search
const results = await travelRepo.search('beach', 10, 0);
```

### Mongoose Models

Define Mongoose schemas for ODM functionality:
```typescript
import { Schema, model, Document } from 'mongoose';
import { ObjectId } from 'mongodb';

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
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  location: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  images: [String],
}, {
  timestamps: true,
});

export const TravelModel = model<ITravel>('Travel', TravelSchema);
```

## API Endpoints

The application now includes database health check endpoints:

- `GET /` - Application status with database information
- `GET /health/database` - Database health check

## Error Handling

All database operations include comprehensive error handling:

- Connection errors are logged and propagated
- Validation errors are caught and returned with appropriate HTTP status codes
- Database query errors are logged with context information

## Performance Considerations

- Connection pooling is configured for optimal performance
- Indexes are created for common query patterns
- Pagination is supported for large datasets
- Text search indexes are available for full-text search

## Development

### Prerequisites

1. MongoDB running locally on port 27017
2. Node.js 18+ installed
3. Environment variables configured

### Running the Application

```bash
# Install dependencies
npm install

# Start MongoDB (if not running)
mongod

# Start the application
npm run dev
```

### Testing Database Connection

Visit `http://localhost:8080/health/database` to check database connectivity.

## Production Deployment

1. Configure AWS Secret Manager with MongoDB connection string
2. Set `LOCAL=false` in environment variables
3. Provide AWS credentials for Secret Manager access
4. Deploy with proper environment configuration

## Troubleshooting

### Connection Issues

- Verify MongoDB is running: `mongosh --eval "db.runCommand('ping')"`
- Check connection string format
- Verify network connectivity
- Check firewall settings

### Performance Issues

- Monitor connection pool usage
- Check query performance with MongoDB profiler
- Optimize indexes based on query patterns
- Consider read replicas for read-heavy workloads
