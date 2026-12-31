declare global {
  type Timer = ReturnType<Window['setTimeout']>
}

export {}