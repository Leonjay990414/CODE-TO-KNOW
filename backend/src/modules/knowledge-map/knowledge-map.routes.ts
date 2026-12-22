import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';

export const knowledgeMapRoutes = Router();

knowledgeMapRoutes.get('/', authenticate, async (req, res, next) => {
  try {
    const profileId = req.auth!.profileId;

    // Auto-sync chapter nodes from user's question banks if not yet created
    const banks = await prisma.questionBank.findMany({
      where: { ownerId: profileId },
      include: { questions: { select: { id: true, chapter: true } } },
    });

    const existingNodes = await prisma.knowledgeNode.findMany({
      where: { profileId },
    });
    const existingTitles = new Set(existingNodes.map((n) => n.title));

    for (const bank of banks) {
      for (const q of bank.questions) {
        const title = q.chapter.trim() || '核心概念';
        if (!existingTitles.has(title)) {
          existingTitles.add(title);
          const createdNode = await prisma.knowledgeNode.create({
            data: {
              profileId,
              title,
              category: bank.subject,
              sourceBankId: bank.id,
              description: `來自題庫《${bank.title}》`,
            },
          });
          await prisma.userKnowledgeMastery.create({
            data: { profileId, nodeId: createdNode.id, level: 'UNLEARNED', score: 0 },
          });
        }
      }
    }

    const [nodes, edges, mastery] = await Promise.all([
      prisma.knowledgeNode.findMany({ where: { profileId }, orderBy: { createdAt: 'asc' } }),
      prisma.knowledgeEdge.findMany({
        where: { fromNode: { profileId } },
      }),
      prisma.userKnowledgeMastery.findMany({ where: { profileId } }),
    ]);

    const masteryMap = new Map(mastery.map((m) => [m.nodeId, m]));
    const enrichedNodes = nodes.map((n) => ({
      ...n,
      mastery: masteryMap.get(n.id) || { level: 'UNLEARNED', score: 0, practiceCount: 0 },
    }));

    return ok(req, res, { nodes: enrichedNodes, edges });
  } catch (err) {
    return next(err);
  }
});

knowledgeMapRoutes.post('/nodes', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(80),
      category: z.string().min(1).max(60).default('核心概念'),
      description: z.string().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '節點資料錯誤');

    const node = await prisma.knowledgeNode.create({
      data: {
        profileId: req.auth!.profileId,
        title: parsed.data.title.trim(),
        category: parsed.data.category.trim(),
        description: parsed.data.description?.trim() || null,
      },
    });
    await prisma.userKnowledgeMastery.create({
      data: { profileId: req.auth!.profileId, nodeId: node.id, level: 'UNLEARNED', score: 0 },
    });

    return ok(req, res, { node }, 201);
  } catch (err) {
    return next(err);
  }
});

knowledgeMapRoutes.post('/edges', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      fromNodeId: z.string().uuid(),
      toNodeId: z.string().uuid(),
      relationType: z.enum(['PREREQUISITE', 'RELATED']).default('RELATED'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '連線參數錯誤');

    const edge = await prisma.knowledgeEdge.create({
      data: parsed.data,
    });
    return ok(req, res, { edge }, 201);
  } catch (err) {
    return next(err);
  }
});
