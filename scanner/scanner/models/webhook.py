from ..utils import Model


class WebhookKey(Model):
	public_key: str


class WebhookEvent(Model, extra="allow"):
	action: str
	kind: str
	id: str | None = None
