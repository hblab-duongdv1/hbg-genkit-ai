import { Response, NextFunction } from "express";

import { flows } from "../../application/workflows/genkit-workflows";
import { RequestWithId } from "../middleware/middleware";

import Logger from "../../shared/utils/logger";
import { ErrorHandler, ErrorResponseFormatter } from "../../shared/tools";
import { 
    getFlowDescription,
    getFlowInputSchema,
    getFlowOutputSchema,
} from "../../utils/helpers/flows";

const logger = Logger.getInstance();
const errorHandler = ErrorHandler.getInstance();
const errorFormatter = ErrorResponseFormatter.getInstance();

export class AppController {
  /**
   * @swagger
   * /api/v1/travel/health:
   *   get:
   *     summary: Health check endpoint
   *     description: Check if the HBG Genkit AI service is running and get basic information
   *     tags: [Health]
   *     responses:
   *       200:
   *         description: Service is healthy
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: "HBG Genkit AI Service is running"
   *                 timestamp:
   *                   type: string
   *                   format: date-time
   *                 requestId:
   *                   type: string
   *                   example: "req_123456789"
   *                 version:
   *                   type: string
   *                   example: "1.0.0"
   *                 flows:
   *                   type: array
   *                   items:
   *                     type: string
   *                   example: ["crawlFlow", "chatFlow"]
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  public getHealth = async (
    req: RequestWithId,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      res.status(200).json({
        success: true,
        message: "HBG Genkit AI Service is running",
        timestamp: new Date().toISOString(),
        requestId: req.requestId,
        version: "1.0.0",
        flows: Object.keys(flows),
      });
    } catch (error) {
      const appError = errorHandler.handleError(
        error as Error,
        {},
        req.requestId
      );

      logger.error("Health check error", {
        requestId: req.requestId,
        error: appError.toJSON(),
      });

      res.status(500).json(errorFormatter.formatErrorResponse(appError));
    }
  };

  /**
   * @swagger
   * /api/v1/travel/flows:
   *   get:
   *     summary: Get available AI flows
   *     description: Retrieve information about all available Genkit AI flows including their schemas
   *     tags: [Flows]
   *     responses:
   *       200:
   *         description: Successfully retrieved flows information
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 data:
   *                   type: object
   *                   properties:
   *                     flows:
   *                       type: array
   *                       items:
   *                         type: object
   *                         properties:
   *                           name:
   *                             type: string
   *                             example: "crawlFlow"
   *                           description:
   *                             type: string
   *                             example: "Crawls and analyzes travel websites"
   *                           inputSchema:
   *                             type: object
   *                           outputSchema:
   *                             type: object
   *                     totalFlows:
   *                       type: integer
   *                       example: 3
   *                 requestId:
   *                   type: string
   *                   example: "req_123456789"
   *       500:
   *         description: Internal server error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Error'
   */
  public getFlows = async (
    req: RequestWithId,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const flowsInfo = Object.keys(flows).map((flowName) => ({
        name: flowName,
        description: getFlowDescription(flowName),
        inputSchema: getFlowInputSchema(flowName),
        outputSchema: getFlowOutputSchema(flowName),
      }));

      res.status(200).json({
        success: true,
        data: {
          flows: flowsInfo,
          totalFlows: flowsInfo.length,
        },
        requestId: req.requestId,
      });
    } catch (error) {
      const appError = errorHandler.handleError(
        error as Error,
        {},
        req.requestId
      );

      logger.error("Get flows error", {
        requestId: req.requestId,
        error: appError.toJSON(),
      });

      res.status(500).json(errorFormatter.formatErrorResponse(appError));
    }
  };
}