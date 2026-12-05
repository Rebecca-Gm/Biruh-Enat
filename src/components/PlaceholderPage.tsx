type PlaceholderPageProps = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section className="placeholder-page" aria-labelledby="placeholder-title">
      <p className="placeholder-page__eyebrow">Not implemented yet</p>
      <h1 id="placeholder-title">{title}</h1>
      <p>{description}</p>
    </section>
  )
}
