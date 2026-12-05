import './title-bar.css';

/** The header of the Downloading and Done screens. */
export function TitleBar({ title }: { title: string }) {
  return (
    <header class="title-bar">
      <h1 class="title-bar-text">{title}</h1>
    </header>
  );
}
