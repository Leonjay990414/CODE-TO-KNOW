import { prisma } from '../src/config/database.js';
import { pdfIntelligenceService } from '../src/modules/resources/pdf-intelligence.service.js';

async function main() {
  console.log('[SEED PDF-LINKS] Synchronizing curated PDF resources...');
  await pdfIntelligenceService.ensureCuratedPdfResourcesSynced();

  const resources = await prisma.pdfResource.findMany({
    where: { isActive: true, storageType: 'BUNDLE' },
    orderBy: [{ domain: 'asc' }, { fileName: 'asc' }],
  });

  const summary: Array<{
    resourceKey: string;
    fileName: string;
    domain: string;
    pages: number;
    hasTextLayer: boolean;
    verifiedLinks: number;
    needsReviewLinks: number;
    status: string;
  }> = [];

  for (const res of resources) {
    // Only theory question bank PDFs have question-item stems for automated question matching
    const isTheoryBankPdf = res.domain === 'THEORY';
    const result = await pdfIntelligenceService.autoDetectLinksForPdfResource(
      res.id,
      { id: 'system-seeder', roles: ['PLATFORM_ADMIN'] },
      {
        persistAsNeedsReview: isTheoryBankPdf,
        verifyDeterministicHighConfidence: isTheoryBankPdf,
      }
    );

    const verifiedCount = await prisma.pdfQuestionLink.count({
      where: { pdfResourceId: res.id, verificationStatus: 'VERIFIED' },
    });
    const reviewCount = await prisma.pdfQuestionLink.count({
      where: { pdfResourceId: res.id, verificationStatus: 'NEEDS_REVIEW' },
    });

    const matchStatus =
      verifiedCount > 0 && reviewCount === 0
        ? 'MATCHED'
        : verifiedCount > 0 || reviewCount > 0
          ? 'NEEDS_REVIEW'
          : 'UNMATCHED';

    summary.push({
      resourceKey: res.resourceKey,
      fileName: res.fileName,
      domain: res.domain,
      pages: result.pageCount,
      hasTextLayer: result.hasTextLayer,
      verifiedLinks: verifiedCount,
      needsReviewLinks: reviewCount,
      status: matchStatus,
    });
  }

  console.log('=== PDF RESOURCE & QUESTION LINK SEED SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error('[SEED PDF-LINKS] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
