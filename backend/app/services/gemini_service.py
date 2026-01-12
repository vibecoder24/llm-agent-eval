"""Gemini API service for simulating customer personas."""

import google.generativeai as genai
from typing import List, Dict, Optional
from app.config import settings


class GeminiService:
    """Service for interacting with Gemini API to simulate customers."""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.gemini_api_key
        if self.api_key:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
        else:
            self.model = None

    def is_configured(self) -> bool:
        """Check if Gemini is properly configured."""
        return self.model is not None and self.api_key is not None

    async def simulate_user_response(
        self,
        system_prompt: str,
        conversation_history: List[Dict[str, str]],
        agent_message: str
    ) -> str:
        """
        Generate a simulated user response based on persona and conversation history.

        Args:
            system_prompt: The persona system prompt with scenario details
            conversation_history: List of {"role": "user"|"assistant", "content": "..."}
            agent_message: The latest message from the agent

        Returns:
            Simulated user response string
        """
        if not self.is_configured():
            raise ValueError("Gemini API key not configured. Set GEMINI_API_KEY in environment.")

        # Build the conversation for Gemini
        # Gemini uses "user" and "model" roles
        chat_history = []

        # Add conversation history
        for msg in conversation_history:
            role = "user" if msg["role"] == "user" else "model"
            chat_history.append({
                "role": role,
                "parts": [msg["content"]]
            })

        # Start a chat with the system prompt as context
        chat = self.model.start_chat(history=chat_history)

        # Create the prompt for generating the user response
        prompt = f"""Based on your persona instructions below, respond to the agent's message.

PERSONA INSTRUCTIONS:
{system_prompt}

AGENT'S MESSAGE:
{agent_message}

Generate your response as the customer (1-3 sentences). Stay in character."""

        try:
            response = chat.send_message(prompt)
            return response.text.strip()
        except Exception as e:
            # Return a fallback response if Gemini fails
            return f"I'm not sure what you mean. Can you explain? (Error: {str(e)[:50]})"

    async def generate_initial_message(
        self,
        system_prompt: str,
        user_goal: str
    ) -> str:
        """
        Generate the initial message from the simulated user.

        Args:
            system_prompt: The persona system prompt
            user_goal: What the user wants to accomplish

        Returns:
            Initial user message to start the conversation
        """
        if not self.is_configured():
            raise ValueError("Gemini API key not configured. Set GEMINI_API_KEY in environment.")

        prompt = f"""Based on your persona instructions below, generate an initial message to start a conversation with a permit agent.

PERSONA INSTRUCTIONS:
{system_prompt}

YOUR GOAL: {user_goal}

Generate your opening message as the customer (1-3 sentences). Stay in character. Start the conversation naturally."""

        try:
            response = self.model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            # Return a generic fallback
            return f"Hi, I need help with a permit. (Error: {str(e)[:50]})"


# Singleton instance
_gemini_service: Optional[GeminiService] = None


def get_gemini_service() -> GeminiService:
    """Get or create the Gemini service singleton."""
    global _gemini_service
    if _gemini_service is None:
        _gemini_service = GeminiService()
    return _gemini_service
