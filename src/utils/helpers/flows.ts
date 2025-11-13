// Helper functions
function getFlowDescription(flowName: string): string {
  const descriptions: Record<string, string> = {
    testFlow: "Simple test flow to verify Genkit registration",
    crawFlow: "Crawl travel data from a single website URL",
    chatBoxFlow: "Chat with AI assistant for travel and general conversation",
    batchCrawlFlow: "Crawl multiple travel websites in batch",
  };
  return descriptions[flowName] || "No description available";
}

function getFlowInputSchema(flowName: string): any {
  const schemas: Record<string, any> = {
    testFlow: {
      message: "string",
    },
    crawFlow: {
      url: "string (URL)",
      options: "object (optional)",
    },
    chatBoxFlow: {
      message: "string",
      conversationId: "string (optional)",
      context: "object (optional)",
      options: "object (optional)",
    },
    batchCrawlFlow: {
      urls: "array of strings (URLs)",
      options: "object (optional)",
    },
  };
  return schemas[flowName] || {};
}

function getFlowOutputSchema(flowName: string): any {
  const schemas: Record<string, any> = {
    testFlow: {
      response: "string",
    },
    crawFlow: {
      success: "boolean",
      data: "object (crawled data)",
      error: "string (optional)",
      retryCount: "number",
      duration: "number",
    },
    chatBoxFlow: {
      success: "boolean",
      response: "string (optional)",
      conversationId: "string (optional)",
      metadata: "object (optional)",
      error: "string (optional)",
      duration: "number",
    },
    batchCrawlFlow: {
      success: "boolean",
      results: "array (crawl results)",
      summary: "object (batch summary)",
      error: "string (optional)",
      duration: "number",
    },
  };
  return schemas[flowName] || {};
}

export {
  getFlowDescription,
  getFlowInputSchema,
  getFlowOutputSchema,
};