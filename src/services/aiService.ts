import { GoogleGenAI, Type } from "@google/genai";
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  setDoc, 
  addDoc, 
  serverTimestamp, 
  increment 
} from "firebase/firestore";
import { db } from "../firebase";
import { SubscriptionTier, AIUsage } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const AI_LIMITS: Record<SubscriptionTier, number> = {
  free: 0,
  starter: 20,
  growth: 100,
  power: 500
};

export const AI_FEATURES = {
  DISPUTE_ASSISTANT: 'dispute_assistant',
  SELLER_RESPONSE: 'seller_response',
  LISTING_ENHANCER: 'listing_enhancer',
  QUALITY_FEEDBACK: 'quality_feedback',
  DISPUTE_SUMMARY: 'dispute_summary',
  CHAT_SUGGESTIONS: 'chat_suggestions',
  RISK_ANALYSIS: 'risk_analysis',
  IMAGE_ANALYSIS: 'image_analysis',
  MAPS_GROUNDING: 'maps_grounding',
  GENERAL_ASSISTANT: 'general_assistant'
};

export async function checkAIUsage(userId: string, tier: SubscriptionTier): Promise<boolean> {
  if (tier === 'free') return false;
  
  const month = new Date().toISOString().slice(0, 7); // YYYY-MM
  const usageRef = doc(db, 'ai_usage', `${userId}_${month}`);
  const usageSnap = await getDoc(usageRef);
  
  if (!usageSnap.exists()) {
    await setDoc(usageRef, {
      userId,
      month,
      count: 0,
      limit: AI_LIMITS[tier]
    });
    return true;
  }
  
  const data = usageSnap.data() as AIUsage;
  return data.count < data.limit;
}

async function logAIRequest(userId: string, feature: string, prompt: string, response: string) {
  const month = new Date().toISOString().slice(0, 7);
  const usageRef = doc(db, 'ai_usage', `${userId}_${month}`);
  
  await setDoc(usageRef, { count: increment(1) }, { merge: true });
  
  await addDoc(collection(db, 'ai_logs'), {
    userId,
    feature,
    prompt,
    response,
    createdAt: serverTimestamp()
  });
}

export async function analyzeImageForListing(userId: string, tier: SubscriptionTier, base64Image: string) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: [
      {
        inlineData: {
          mimeType: "image/jpeg",
          data: base64Image,
        },
      },
      {
        text: "Analyze this image and suggest listing details for a campus marketplace. Provide a title, description, category, and estimated fair price.",
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: { type: Type.STRING },
          suggestedPrice: { type: Type.NUMBER }
        },
        required: ["title", "description", "category", "suggestedPrice"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.IMAGE_ANALYSIS, "Image Analysis", res.text || "");
  return result;
}

export async function getSafePickupLocations(userId: string, tier: SubscriptionTier, campus: string) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Suggest 3 safe and popular pickup locations for students at ${campus}. Use Google Maps to find real locations.`,
    config: {
      tools: [{ googleMaps: {} }],
    },
  });

  const res = await model;
  const result = res.text || "";
  const groundingChunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks;
  const links = groundingChunks?.map((chunk: any) => chunk.maps?.uri).filter(Boolean) || [];
  
  await logAIRequest(userId, AI_FEATURES.MAPS_GROUNDING, campus, result);
  return { text: result, links };
}

export async function getGeneralAssistantResponse(userId: string, tier: SubscriptionTier, history: { role: 'user' | 'model', parts: { text: string }[] }[]) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const chat = ai.chats.create({
    model: "gemini-3.1-pro-preview",
    config: {
      systemInstruction: "You are CampusLock Assistant. Help students with buying, selling, and safety on campus. Be professional, helpful, and concise.",
    },
    history: history.slice(0, -1)
  });

  const lastMessage = history[history.length - 1].parts[0].text;
  const res = await chat.sendMessage({ message: lastMessage });
  
  await logAIRequest(userId, AI_FEATURES.GENERAL_ASSISTANT, lastMessage, res.text || "");
  return res.text || "I'm sorry, I couldn't process that.";
}

export async function getDisputeAssistance(userId: string, tier: SubscriptionTier, data: any) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `As a dispute assistant for CampusLock, help this buyer clarify their complaint. 
    Buyer claims: ${data.explanation}
    Reason: ${data.reason}
    
    Provide:
    1. 3 structured follow-up questions to clarify the issue.
    2. A suggested structured complaint summary.
    3. Missing evidence suggestions.
    4. Best resolution recommendation.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
          missingEvidence: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedResolution: { type: Type.STRING }
        },
        required: ["questions", "summary", "missingEvidence", "recommendedResolution"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.DISPUTE_ASSISTANT, data.explanation, res.text || "");
  return result;
}

export async function getSellerResponseAssistance(userId: string, tier: SubscriptionTier, dispute: any) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `As a seller assistant, help this seller respond to a dispute.
    Buyer's complaint: ${dispute.explanation}
    Buyer's reason: ${dispute.reason}
    
    Provide:
    1. Interpretation of the complaint.
    2. A drafted professional response.
    3. Weak points in a potential "I did nothing wrong" defense.
    4. Fair resolution options to suggest.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          interpretation: { type: Type.STRING },
          draftResponse: { type: Type.STRING },
          weakPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          fairOptions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["interpretation", "draftResponse", "weakPoints", "fairOptions"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.SELLER_RESPONSE, dispute.explanation, res.text || "");
  return result;
}

export async function getListingEnhancement(userId: string, tier: SubscriptionTier, listing: any) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Enhance this marketplace listing for better sales and fewer disputes.
    Title: ${listing.title}
    Description: ${listing.description}
    Category: ${listing.category}
    Price: ${listing.price}
    
    Provide:
    1. Improved Title.
    2. Improved Description.
    3. Wording suggestions.
    4. Vague/Risky parts to fix.
    5. Missing details to add.
    6. Price guidance.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          improvedTitle: { type: Type.STRING },
          improvedDescription: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          riskyParts: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
          priceGuidance: { type: Type.STRING }
        },
        required: ["improvedTitle", "improvedDescription", "suggestions", "riskyParts", "missingDetails", "priceGuidance"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.LISTING_ENHANCER, listing.title, res.text || "");
  return result;
}

export async function getListingQualityFeedback(userId: string, tier: SubscriptionTier, listing: any) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Evaluate the quality of this listing.
    Title: ${listing.title}
    Description: ${listing.description}
    Images count: ${listing.images?.length || 0}
    
    Flag:
    1. Blurry image risks (general advice).
    2. Image count adequacy.
    3. Product detail coverage.
    4. Text-image mismatch risks.
    5. Description quality score (1-10).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          imageAdvice: { type: Type.STRING },
          isImageCountAdequate: { type: Type.BOOLEAN },
          detailCoverage: { type: Type.STRING },
          mismatchRisks: { type: Type.STRING },
          qualityScore: { type: Type.NUMBER }
        },
        required: ["imageAdvice", "isImageCountAdequate", "detailCoverage", "mismatchRisks", "qualityScore"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.QUALITY_FEEDBACK, listing.title, res.text || "");
  return result;
}

export async function getDisputeSummary(userId: string, tier: SubscriptionTier, dispute: any, messages: any[]) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const chatHistory = messages.map(m => `${m.senderId}: ${m.text}`).join("\n");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Summarize this dispute for admin review.
    Buyer Claim: ${dispute.explanation}
    Seller Response: ${dispute.sellerResponse || "No response yet"}
    Chat History:
    ${chatHistory}
    
    Provide:
    1. Buyer side summary.
    2. Seller side summary.
    3. Key disagreement points.
    4. Likely next step recommendation.
    5. Timeline of events (if Power tier).`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          buyerSummary: { type: Type.STRING },
          sellerSummary: { type: Type.STRING },
          disagreementPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextStep: { type: Type.STRING },
          timeline: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["buyerSummary", "sellerSummary", "disagreementPoints", "nextStep"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.DISPUTE_SUMMARY, dispute.explanation, res.text || "");
  return result;
}

export async function getChatSuggestions(userId: string, tier: SubscriptionTier, order: any, messages: any[]) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const chatHistory = messages.slice(-5).map(m => `${m.senderId}: ${m.text}`).join("\n");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Suggest 3 useful chat prompts for this order.
    Order Status: ${order.status}
    Recent Chat:
    ${chatHistory}
    
    Suggestions should help:
    - Confirm delivery timeline
    - Ask for proof of delivery
    - Clarify item condition
    - Confirm pickup point
    - Restate promises`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["suggestions"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.CHAT_SUGGESTIONS, "Chat Suggestions", res.text || "");
  return result;
}

export async function getRiskAnalysis(userId: string, tier: SubscriptionTier, data: any) {
  if (!(await checkAIUsage(userId, tier))) throw new Error("AI usage limit reached");

  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analyze this data for risk and fraud.
    Data: ${JSON.stringify(data)}
    
    Flag:
    - Repeated complaint patterns
    - Suspicious refund behavior
    - Off-platform payment attempts
    - Duplicated listing behavior`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
          riskLevel: { type: Type.STRING, enum: ["low", "medium", "high"] },
          reasoning: { type: Type.STRING }
        },
        required: ["riskFlags", "riskLevel", "reasoning"]
      }
    }
  });

  const res = await model;
  const result = JSON.parse(res.text || "{}");
  await logAIRequest(userId, AI_FEATURES.RISK_ANALYSIS, "Risk Analysis", res.text || "");
  return result;
}
