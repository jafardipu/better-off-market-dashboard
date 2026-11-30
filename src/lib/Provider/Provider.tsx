"use client";
import { persistor, store } from "@/redux/store";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import FirebaseProvider from "./FirebaseProvider";
import { SocketProvider } from "@/context/SocketContextApi";
import { syncTokenFromCookie } from "@/redux/api/sessionRefresh";

const Providers = ({ children }: { children: React.ReactNode }) => {
  return (
    <Provider store={store}>
      <PersistGate
        loading={null}
        persistor={persistor}
        // Before anything renders: pick up a token middleware.ts renewed, or
        // log out if it ended the session, so no request or socket starts with
        // the old token.
        onBeforeLift={() => syncTokenFromCookie(store)}
      >
        <SocketProvider>
          <FirebaseProvider>{children}</FirebaseProvider>
        </SocketProvider>
      </PersistGate>
    </Provider>
  );
};

export default Providers;
