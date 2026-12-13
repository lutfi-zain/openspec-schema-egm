export async function deliver(event, send) {
  const status = await send(event);
  return status === 503 ? send(event) : status;
}
