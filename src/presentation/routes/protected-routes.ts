import { Router } from 'express';
import { FirebaseAuthMiddleware } from '../../shared/middleware/firebase-auth';
import { MiddlewareManager } from '../middleware/middleware';

const router = Router();

// Apply middleware
router.use(MiddlewareManager.requestIdMiddleware as any);
router.use(MiddlewareManager.corsMiddleware);
router.use(MiddlewareManager.securityMiddleware);
router.use(MiddlewareManager.rateLimitMiddleware as any);

// All routes in this file require authentication
router.use(FirebaseAuthMiddleware.verifyToken as any);

/**
 * @swagger
 * /api/v1/protected/profile:
 *   get:
 *     summary: Get user profile
 *     description: Retrieve the authenticated user's profile information
 *     tags: [Authentication]
 *     security:
 *       - FirebaseAuth: []
 *     responses:
 *       200:
 *         description: Successfully retrieved user profile
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/UserProfile'
 *       401:
 *         description: Unauthorized - invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Example protected endpoint - requires authentication
router.get('/profile', (req, res) => {
  const user = (req as any).user;
  res.json({
    success: true,
    message: 'User profile retrieved successfully',
    data: {
      uid: user.uid,
      email: user.email,
      emailVerified: user.email_verified,
      name: user.name,
      picture: user.picture,
      customClaims: user.customClaims,
    },
    requestId: (req as any).requestId,
  });
});

/**
 * @swagger
 * /api/v1/protected/admin/users:
 *   get:
 *     summary: Get admin users (Admin only)
 *     description: Retrieve admin users information. Requires admin role.
 *     tags: [Authentication, Admin]
 *     security:
 *       - FirebaseAuth: []
 *     responses:
 *       200:
 *         description: Successfully retrieved admin information
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         message:
 *                           type: string
 *                           example: "This endpoint requires admin role"
 *                         user:
 *                           type: string
 *                           example: "user123"
 *       401:
 *         description: Unauthorized - invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - insufficient permissions (not admin)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Example admin endpoint - requires admin role
router.get('/admin/users', 
  FirebaseAuthMiddleware.requireRole('admin') as any,
  (req, res) => {
    res.json({
      success: true,
      message: 'Admin users endpoint',
      data: {
        message: 'This endpoint requires admin role',
        user: (req as any).user.uid,
      },
      requestId: (req as any).requestId,
    });
  }
);

/**
 * @swagger
 * /api/v1/protected/secure-action:
 *   post:
 *     summary: Perform secure action
 *     description: Execute a secure action that requires authentication but no specific role
 *     tags: [Authentication]
 *     security:
 *       - FirebaseAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               action:
 *                 type: string
 *                 example: "update_preferences"
 *               data:
 *                 type: object
 *     responses:
 *       200:
 *         description: Successfully performed secure action
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       type: object
 *                       properties:
 *                         performedBy:
 *                           type: string
 *                           example: "user123"
 *                         timestamp:
 *                           type: string
 *                           format: date-time
 *       401:
 *         description: Unauthorized - invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Example endpoint that requires authentication but no specific role
router.post('/secure-action', (req, res) => {
  const user = (req as any).user;
  res.json({
    success: true,
    message: 'Secure action completed',
    data: {
      performedBy: user.uid,
      timestamp: new Date().toISOString(),
    },
    requestId: (req as any).requestId,
  });
});

export default router;
