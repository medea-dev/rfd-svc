import type { PropsWithChildren } from "react";
import { Header } from "./header";
import { Footer } from "./footer";

export const Shell = ({ children }: PropsWithChildren) => {
  return (
    <div className="flex flex-1 flex-col">
      <Header />

      <main className="flex flex-1 flex-col">
        {children}
      </main>

      <Footer />
    </div>
  );
};
