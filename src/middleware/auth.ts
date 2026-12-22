import type { Context, Next } from 'hono';
import type { ApiGatewayClient, VerifiedSession } from '../clients/apiGatewayClient.js';

export type StudioAuthEnv = {
  Variables: {
    session: VerifiedSession;
  };
};

/**
 * Verifies Studio UI user ownership of `:projectId` via Control Plane (through API Gateway).
 */
export function requireProjectOwner(gatewayClient: ApiGatewayClient) {
  return async (c: Context<StudioAuthEnv>, next: Next) => {
    const projectId = c.req.param('projectId') ?? '';
    const authHdr = c.req.header('Authorization') ?? '';
    const bearer = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : (c.req.query('token') ?? '');
    if (!bearer) {
      return c.json({ error: 'Unauthorized: missing user Bearer token' }, 401);
    }
    const session = await gatewayClient.controlPlane.verifyUserSession(bearer, projectId);
    if (!session || (projectId && session.projectIds.length > 0 && !session.projectIds.includes(projectId))) {
      return c.json({ error: 'Forbidden: you do not own this project' }, 403);
    }
    c.set('session', session);
    await next();
  };
}
