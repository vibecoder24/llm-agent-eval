"""Eval Tool client for fetching prompts and submitting traces."""

import httpx
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, field


@dataclass
class PromptConfig:
    """Configuration for a prompt."""
    name: str
    content: str
    version: str
    parameters: Dict[str, Any] = field(default_factory=dict)
    prompt_type: str = "default"


class EvalClient:
    """
    Client for interacting with the Eval Tool API.

    Example:
        client = EvalClient(
            eval_server="http://localhost:8000",
            project_id="my-project"
        )

        # Fetch a specific prompt
        prompt = client.get_prompt("system_prompt")

        # Fetch all prompts for the project
        prompts = client.get_all_prompts()
    """

    def __init__(
        self,
        eval_server: str = "http://localhost:8000",
        project_id: Optional[str] = None,
        api_key: Optional[str] = None,
        timeout: float = 30.0
    ):
        """
        Initialize the EvalClient.

        Args:
            eval_server: URL of the eval tool server
            project_id: Project ID to scope prompts to
            api_key: Optional API key for authentication
            timeout: Request timeout in seconds
        """
        self.eval_server = eval_server.rstrip("/")
        self.project_id = project_id
        self.api_key = api_key
        self.timeout = timeout
        self._prompt_cache: Dict[str, PromptConfig] = {}
        self._prompts_loaded = False

    def _get_headers(self) -> Dict[str, str]:
        """Get request headers."""
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    def get_prompt(
        self,
        name: str,
        version: Optional[str] = None,
        use_cache: bool = True
    ) -> Optional[PromptConfig]:
        """
        Fetch a prompt by name from the eval tool.

        Args:
            name: Prompt name/identifier
            version: Specific version to fetch (default: active version)
            use_cache: Whether to use cached prompts

        Returns:
            PromptConfig if found, None otherwise
        """
        cache_key = f"{name}:{version or 'active'}"

        if use_cache and cache_key in self._prompt_cache:
            return self._prompt_cache[cache_key]

        try:
            with httpx.Client(timeout=self.timeout) as client:
                if version:
                    # Fetch specific version
                    url = f"{self.eval_server}/api/prompts/{name}/versions"
                    params = {}
                    if self.project_id:
                        params["project_id"] = self.project_id

                    response = client.get(url, headers=self._get_headers(), params=params)
                    response.raise_for_status()

                    versions = response.json()
                    prompt_data = next(
                        (p for p in versions if p.get("version") == version),
                        None
                    )
                else:
                    # Fetch active version
                    url = f"{self.eval_server}/api/prompts/{name}/active"
                    params = {}
                    if self.project_id:
                        params["project_id"] = self.project_id

                    response = client.get(url, headers=self._get_headers(), params=params)
                    if response.status_code == 404:
                        return None
                    response.raise_for_status()
                    prompt_data = response.json()

                if prompt_data:
                    config = PromptConfig(
                        name=prompt_data["name"],
                        content=prompt_data["content"],
                        version=prompt_data.get("version", "v1"),
                        parameters=prompt_data.get("parameters", {}),
                        prompt_type=prompt_data.get("prompt_type", "default")
                    )
                    self._prompt_cache[cache_key] = config
                    return config

        except httpx.HTTPError as e:
            print(f"[langgraph-eval] Warning: Failed to fetch prompt '{name}': {e}")
            return None

        return None

    def get_all_prompts(self, use_cache: bool = True) -> Dict[str, PromptConfig]:
        """
        Fetch all prompts for the project.

        Returns:
            Dict mapping prompt names to their active PromptConfig
        """
        if use_cache and self._prompts_loaded:
            return {k.split(":")[0]: v for k, v in self._prompt_cache.items() if k.endswith(":active")}

        try:
            with httpx.Client(timeout=self.timeout) as client:
                url = f"{self.eval_server}/api/prompts"
                params = {}
                if self.project_id:
                    params["project_id"] = self.project_id

                response = client.get(url, headers=self._get_headers(), params=params)
                response.raise_for_status()

                prompts = response.json()
                result = {}

                for prompt_data in prompts:
                    if prompt_data.get("active", False):
                        config = PromptConfig(
                            name=prompt_data["name"],
                            content=prompt_data["content"],
                            version=prompt_data.get("version", "v1"),
                            parameters=prompt_data.get("parameters", {}),
                            prompt_type=prompt_data.get("prompt_type", "default")
                        )
                        result[config.name] = config
                        self._prompt_cache[f"{config.name}:active"] = config

                self._prompts_loaded = True
                return result

        except httpx.HTTPError as e:
            print(f"[langgraph-eval] Warning: Failed to fetch prompts: {e}")
            return {}

    def clear_cache(self):
        """Clear the prompt cache."""
        self._prompt_cache.clear()
        self._prompts_loaded = False

    def submit_trace(
        self,
        session_id: str,
        execution_trace: List[Dict[str, Any]],
        user_message: str,
        assistant_message: str,
        collected_fields: Optional[Dict[str, Any]] = None,
        prompt_version: Optional[str] = None
    ) -> Optional[str]:
        """
        Submit an execution trace to the eval tool.

        Args:
            session_id: Unique session identifier
            execution_trace: List of execution steps
            user_message: User's input message
            assistant_message: Agent's response
            collected_fields: Any fields collected during execution
            prompt_version: Version of prompts used

        Returns:
            Trace ID if successful, None otherwise
        """
        try:
            with httpx.Client(timeout=self.timeout) as client:
                payload = {
                    "session_id": session_id,
                    "execution_trace": execution_trace,
                    "user_message": user_message,
                    "assistant_message": assistant_message,
                    "intent_state": {
                        "collected_fields": collected_fields or {},
                        "missing_fields": [],
                        "task_queue": []
                    },
                    "prompt_version": prompt_version
                }

                if self.project_id:
                    payload["project_id"] = self.project_id

                response = client.post(
                    f"{self.eval_server}/api/traces",
                    json=payload,
                    headers=self._get_headers()
                )
                response.raise_for_status()
                return response.json().get("id")

        except httpx.HTTPError as e:
            print(f"[langgraph-eval] Warning: Failed to submit trace: {e}")
            return None
