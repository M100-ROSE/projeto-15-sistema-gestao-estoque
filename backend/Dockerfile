# Multi-stage: build com SDK .NET 10 (mesmo TargetFramework do backend.csproj) e runtime ASP.NET Core 10.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY backend.csproj ./
RUN dotnet restore backend.csproj

COPY . .
RUN dotnet publish backend.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_URLS=http://+:5000
ENV PORT=5000

COPY --from=build /app/publish .
RUN mkdir -p /app/data

EXPOSE 5000
ENTRYPOINT ["dotnet", "backend.dll"]
