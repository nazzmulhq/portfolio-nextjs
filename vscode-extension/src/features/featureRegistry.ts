export const FEATURE_KEYS = {
    basicTools: "basic_tools",
    aiGeneration: "ai_generation",
    advancedAnalysis: "advanced_analysis",
    voiceAssistant: "voice_assistant",
    teamFeatures: "team_features",
    petsCompanion: "pets_companion",
} as const;

export type FeatureKey = (typeof FEATURE_KEYS)[keyof typeof FEATURE_KEYS];
