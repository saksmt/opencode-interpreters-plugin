{
  description = "opencode-interpreters-plugin package, overlay, and dev shell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    {
      self,
      nixpkgs,
      flake-utils,
    }:
    let
      version =
        if self ? dirtyRev then
          self.dirtyRev
        else if self ? rev then
          self.rev
        else
          "0-unstable-${self.lastModifiedDate or "unknown"}";
    in
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
        opencodeInterpretersPlugin = pkgs.callPackage ./nix/package.nix {
          src = self.outPath;
          inherit version;
        };
      in
      {
        packages.opencode-interpreters-plugin = opencodeInterpretersPlugin;
        packages.default = opencodeInterpretersPlugin;

        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [
            bun
            nodejs_22
            biome
          ];

          shellHook = ''
            export BIOME_BINARY=${pkgs.biome}/bin/biome

            mkdir -p .pkgs &>/dev/null
            rm -f .pkgs/{biome,bun,node} &>/dev/null
            ln -s ${pkgs.biome} .pkgs/biome
            ln -s ${pkgs.bun} .pkgs/bun
            ln -s ${pkgs.nodejs_22} .pkgs/node
          '';
        };
      }
    )
    // {
      # Adds only the plugin package to a consuming nixpkgs set, built from
      # that set's stdenv, system, and bun.
      overlays.default = final: prev: {
        opencode-interpreters-plugin = final.callPackage ./nix/package.nix {
          src = self.outPath;
          inherit version;
        };
      };
    };
}
