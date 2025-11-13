import { Request, Response } from 'express';
import { TravelMongoRepository } from '../../infrastructure/repositories/travel-repository';
import Logger from '../../shared/utils/logger';

export class TravelMongoController {
  private travelRepository: TravelMongoRepository;
  private logger = Logger.getInstance();

  constructor() {
    this.travelRepository = new TravelMongoRepository();
  }

  public createTravel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { title, description, location, price, images } = req.body;

      if (!title || !description || !location || !price) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: title, description, location, price',
        });
        return;
      }

      const travel = await this.travelRepository.create({
        title,
        description,
        location,
        price: Number(price),
        images: images || [],
      });

      res.status(201).json({
        success: true,
        message: 'Travel created successfully',
        data: travel,
      });
    } catch (error) {
      this.logger.error('Failed to create travel', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      res.status(500).json({
        success: false,
        message: 'Failed to create travel',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  public getTravels = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const skip = parseInt(req.query.skip as string) || 0;

      const travels = await this.travelRepository.findAll(limit, skip);
      const total = await this.travelRepository.count();

      res.json({
        success: true,
        data: travels,
        pagination: {
          total,
          limit,
          skip,
          hasMore: skip + limit < total,
        },
      });
    } catch (error) {
      this.logger.error('Failed to get travels', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      res.status(500).json({
        success: false,
        message: 'Failed to get travels',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  public getTravelById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const travel = await this.travelRepository.findById(id);

      if (!travel) {
        res.status(404).json({
          success: false,
          message: 'Travel not found',
        });
        return;
      }

      res.json({
        success: true,
        data: travel,
      });
    } catch (error) {
      this.logger.error('Failed to get travel by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id: req.params.id,
      });
      res.status(500).json({
        success: false,
        message: 'Failed to get travel',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  public searchTravels = async (req: Request, res: Response): Promise<void> => {
    try {
      const { q } = req.query;
      const limit = parseInt(req.query.limit as string) || 10;
      const skip = parseInt(req.query.skip as string) || 0;

      if (!q) {
        res.status(400).json({
          success: false,
          message: 'Search query is required',
        });
        return;
      }

      const travels = await this.travelRepository.search(q as string, limit, skip);

      res.json({
        success: true,
        data: travels,
        pagination: {
          limit,
          skip,
          query: q,
        },
      });
    } catch (error) {
      this.logger.error('Failed to search travels', {
        error: error instanceof Error ? error.message : 'Unknown error',
        query: req.query.q,
      });
      res.status(500).json({
        success: false,
        message: 'Failed to search travels',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  public updateTravel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const travel = await this.travelRepository.update(id, updates);

      if (!travel) {
        res.status(404).json({
          success: false,
          message: 'Travel not found',
        });
        return;
      }

      res.json({
        success: true,
        message: 'Travel updated successfully',
        data: travel,
      });
    } catch (error) {
      this.logger.error('Failed to update travel', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id: req.params.id,
      });
      res.status(500).json({
        success: false,
        message: 'Failed to update travel',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  public deleteTravel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const deleted = await this.travelRepository.delete(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: 'Travel not found',
        });
        return;
      }

      res.json({
        success: true,
        message: 'Travel deleted successfully',
      });
    } catch (error) {
      this.logger.error('Failed to delete travel', {
        error: error instanceof Error ? error.message : 'Unknown error',
        id: req.params.id,
      });
      res.status(500).json({
        success: false,
        message: 'Failed to delete travel',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };
}
