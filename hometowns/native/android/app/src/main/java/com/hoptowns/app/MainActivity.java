package com.hoptowns.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(HoptownsPlugin.class);
        super.onCreate(state);
    }
}
